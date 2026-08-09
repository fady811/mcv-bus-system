using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class TripSchedulingService : ITripSchedulingService
{
    private readonly AppDbContext _db;

    public TripSchedulingService(AppDbContext db) => _db = db;

    public TimeSpan CalculateExpectedDuration(Route route)
    {
        var stops = route.RouteStops.OrderBy(rs => rs.StopOrder).ToList();
        if (stops.Count < 2) return TimeSpan.FromHours(1);
        return stops.Last().ScheduledTime - stops.First().ScheduledTime;
    }

    public async Task<int?> GetConflictingTripForDriverAsync(
        int driverId, DateTime start, DateTime end, int? excludeTripId, CancellationToken ct)
    {
        var candidates = await _db.Trips
            .Where(t => t.DriverId == driverId
                     && t.Status != TripStatus.Cancelled
                     && t.Status != TripStatus.Completed
                     && (excludeTripId == null || t.TripId != excludeTripId))
            .Include(t => t.Route)
                .ThenInclude(r => r.RouteStops)
            .ToListAsync(ct);

        return FindOverlap(candidates, start, end);
    }

    public async Task<int?> GetConflictingTripForBusAsync(
        int busId, DateTime start, DateTime end, int? excludeTripId, CancellationToken ct)
    {
        var candidates = await _db.Trips
            .Where(t => t.BusId == busId
                     && t.Status != TripStatus.Cancelled
                     && t.Status != TripStatus.Completed
                     && (excludeTripId == null || t.TripId != excludeTripId))
            .Include(t => t.Route)
                .ThenInclude(r => r.RouteStops)
            .ToListAsync(ct);

        return FindOverlap(candidates, start, end);
    }

    private int? FindOverlap(IReadOnlyList<Trip> candidates, DateTime start, DateTime end)
    {
        foreach (var trip in candidates)
        {
            var existingStart = trip.ScheduledStart;
            var existingEnd = existingStart + CalculateExpectedDuration(trip.Route);
            if (existingStart < end && start < existingEnd)
                return trip.TripId;
        }
        return null;
    }
}
