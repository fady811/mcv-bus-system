using McvBus.Application.Common;
using McvBus.Application.DTOs.Locations;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class TripLocationService : ITripLocationService
{
    private readonly AppDbContext _db;
    private readonly ITrackingHubContext _hub;

    public TripLocationService(AppDbContext db, ITrackingHubContext hub)
    {
        _db = db;
        _hub = hub;
    }

    public async Task<LocationBatchResponse> IngestBatchAsync(
        int tripId, LocationBatchRequest request, int driverId, CancellationToken ct)
    {
        var trip = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        // Hard Rule 5: ownership check separate from permission/role check
        if (trip.DriverId != driverId)
            throw new ForbiddenException("You can only submit locations for your own trip.");

        if (trip.Status != TripStatus.InProgress)
            throw new ConflictException(
                "Locations can only be ingested while the trip is InProgress.",
                ErrorCodes.TripNotInProgress);

        var sorted = request.Points.OrderBy(p => p.RecordedAt).ToList();

        var cutoff = DateTime.UtcNow.AddHours(-24);
        var rejected = 0;
        var candidates = new List<LocationPointRequest>();
        foreach (var p in sorted)
        {
            if (p.RecordedAt.ToUniversalTime() < cutoff) { rejected++; continue; }
            candidates.Add(p);
        }

        var clientIds = candidates.Select(p => p.ClientPointId).ToList();
        var existingIds = (await _db.TripLocations
            .Where(l => l.TripId == tripId && clientIds.Contains(l.ClientPointId))
            .Select(l => l.ClientPointId)
            .ToListAsync(ct)).ToHashSet();

        var duplicates = 0;
        var newEntities = new List<TripLocation>();
        foreach (var p in candidates)
        {
            if (existingIds.Contains(p.ClientPointId)) { duplicates++; continue; }
            newEntities.Add(ToEntity(tripId, p));
        }

        _db.TripLocations.AddRange(newEntities);

        int accepted;
        try
        {
            await _db.SaveChangesAsync(ct);
            accepted = newEntities.Count;
        }
        catch (DbUpdateException)
        {
            // Race: a duplicate slipped past the pre-check between read and write.
            // Fall back to inserting one at a time so genuine duplicates are counted, not lost.
            foreach (var entity in newEntities)
                _db.Entry(entity).State = EntityState.Detached;

            accepted = 0;
            foreach (var entity in newEntities)
            {
                _db.TripLocations.Add(entity);
                try
                {
                    await _db.SaveChangesAsync(ct);
                    accepted++;
                }
                catch (DbUpdateException)
                {
                    _db.Entry(entity).State = EntityState.Detached;
                    duplicates++;
                }
            }
        }

        // Geofence evaluation is deferred to Phase 7 (IGeofenceService not yet implemented).
        var geofenceEvents = new List<GeofenceEventDto>();

        // Broadcast only the newest accepted point per batch (spec §6).
        var newest = newEntities
            .Where(e => e.AccuracyMeters is null or <= 100)
            .MaxBy(e => e.RecordedAt);
        if (newest is not null)
        {
            _ = _hub.SendLocationUpdatedAsync(tripId, new LocationUpdatedPayload(
                tripId, (double)newest.Latitude, (double)newest.Longitude,
                newest.Speed.HasValue ? (double)newest.Speed.Value : null,
                newest.Heading.HasValue ? (double)newest.Heading.Value : null,
                newest.RecordedAt), ct);
        }

        return new LocationBatchResponse(accepted, duplicates, rejected, geofenceEvents);
    }

    public async Task<IReadOnlyList<TripLocationDto>> GetLocationsAsync(
        int tripId, DateTime? from, DateTime? to, bool simplify, CancellationToken ct)
    {
        _ = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        var q = _db.TripLocations.Where(l => l.TripId == tripId);
        if (from.HasValue) q = q.Where(l => l.RecordedAt >= from.Value.ToUniversalTime());
        if (to.HasValue) q = q.Where(l => l.RecordedAt <= to.Value.ToUniversalTime());

        var points = await q
            .OrderBy(l => l.RecordedAt)
            .Select(l => MapDto(l))
            .ToListAsync(ct);

        if (!simplify || points.Count < 3) return points;

        var wrapped = points.Select(p => new PointWrapper(p)).ToList();
        var simplified = DouglasPeucker.Simplify(wrapped, epsilon: 0.00005);
        return simplified.Select(w => w.Dto).ToList();
    }

    public async Task<TripLocationDto?> GetLatestLocationAsync(int tripId, CancellationToken ct)
    {
        var latest = await _db.TripLocations
            .Where(l => l.TripId == tripId)
            .OrderByDescending(l => l.RecordedAt)
            .FirstOrDefaultAsync(ct);
        return latest is null ? null : MapDto(latest);
    }

    public async Task<IReadOnlyList<LiveTripDto>> GetLiveTrackingAsync(CancellationToken ct)
    {
        var activeTrips = await _db.Trips
            .Include(t => t.Route)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .Where(t => t.Status == TripStatus.InProgress)
            .ToListAsync(ct);

        if (activeTrips.Count == 0) return [];

        var tripIds = activeTrips.Select(t => t.TripId).ToList();
        var latestByTrip = await _db.TripLocations
            .Where(l => tripIds.Contains(l.TripId))
            .GroupBy(l => l.TripId)
            .Select(g => g.OrderByDescending(x => x.RecordedAt).First())
            .ToListAsync(ct);
        var latestMap = latestByTrip.ToDictionary(l => l.TripId);

        return activeTrips.Select(trip =>
        {
            var delay = (int)(DateTime.UtcNow - trip.ScheduledStart).TotalMinutes;
            latestMap.TryGetValue(trip.TripId, out var latest);
            return new LiveTripDto(
                trip.TripId, trip.RouteId, trip.Route.RouteName,
                trip.Bus.PlateNumber, trip.Driver.FullName,
                delay,
                latest is null ? null : MapDto(latest));
        }).ToList();
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private static TripLocation ToEntity(int tripId, LocationPointRequest p) => new()
    {
        TripId = tripId,
        ClientPointId = p.ClientPointId,
        Latitude = p.Latitude,
        Longitude = p.Longitude,
        Speed = p.Speed,
        Heading = p.Heading,
        AccuracyMeters = p.AccuracyMeters,
        BatteryLevel = p.BatteryLevel,
        RecordedAt = p.RecordedAt.ToUniversalTime(),
        ReceivedAt = DateTime.UtcNow,
        IsSynced = true,
    };

    private static TripLocationDto MapDto(TripLocation l) => new(
        l.LocationId, l.ClientPointId, l.Latitude, l.Longitude,
        l.Speed, l.Heading, l.AccuracyMeters, l.BatteryLevel, l.RecordedAt);

    private sealed class PointWrapper : DouglasPeucker.IPoint2D
    {
        public TripLocationDto Dto { get; }
        public double X => (double)Dto.Longitude;
        public double Y => (double)Dto.Latitude;
        public PointWrapper(TripLocationDto dto) => Dto = dto;
    }
}
