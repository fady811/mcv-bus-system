using McvBus.Application.Common;
using McvBus.Application.DTOs.Trips;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class TripService : ITripService
{
    private readonly AppDbContext _db;
    private readonly ITripSchedulingService _scheduling;
    private readonly INotificationService _notifications;
    private readonly ITrackingHubContext _hub;

    public TripService(AppDbContext db, ITripSchedulingService scheduling, INotificationService notifications, ITrackingHubContext hub)
    {
        _db = db;
        _scheduling = scheduling;
        _notifications = notifications;
        _hub = hub;
    }

    // ── Queries ───────────────────────────────────────────────────────────────

    public async Task<PagedResult<TripSummaryDto>> GetTripsAsync(TripListQuery query, CancellationToken ct)
    {
        var q = _db.Trips
            .Include(t => t.Route)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .AsQueryable();

        if (query.Date.HasValue)
            q = q.Where(t => t.TripDate == query.Date.Value);
        if (query.From.HasValue)
            q = q.Where(t => t.TripDate >= query.From.Value);
        if (query.To.HasValue)
            q = q.Where(t => t.TripDate <= query.To.Value);
        if (query.RouteId.HasValue)
            q = q.Where(t => t.RouteId == query.RouteId.Value);
        if (query.DriverId.HasValue)
            q = q.Where(t => t.DriverId == query.DriverId.Value);
        if (query.BusId.HasValue)
            q = q.Where(t => t.BusId == query.BusId.Value);
        if (query.Status.HasValue)
            q = q.Where(t => t.Status == query.Status.Value);

        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);
        var total = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(t => t.ScheduledStart)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(t => MapSummary(t))
            .ToListAsync(ct);

        return new PagedResult<TripSummaryDto>
        {
            Items     = items,
            TotalCount = total,
            Page      = page,
            PageSize  = size,
        };
    }

    public async Task<TripDetailDto> GetTripByIdAsync(int tripId, CancellationToken ct)
    {
        var trip = await LoadTripAsync(tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);
        return MapDetail(trip);
    }

    public async Task<IReadOnlyList<TripSummaryDto>> GetMyTripsAsync(int driverId, DateOnly from, DateOnly to, CancellationToken ct) =>
        await _db.Trips
            .Include(t => t.Route)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .Where(t => t.DriverId == driverId && t.TripDate >= from && t.TripDate <= to)
            .OrderBy(t => t.TripDate).ThenBy(t => t.ScheduledStart)
            .Select(t => MapSummary(t))
            .ToListAsync(ct);

    /// Employee trip history — trips on any route the employee is assigned to,
    /// not trips they personally own (employees don't drive). Newest first,
    /// matching the "history" framing of Mobile app Phase 5.
    public async Task<IReadOnlyList<TripSummaryDto>> GetMyTripsForEmployeeAsync(int userId, DateOnly from, DateOnly to, CancellationToken ct)
    {
        var user = await _db.Users
            .Include(u => u.EmployeeRoutes)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

        var routeIds = user?.EmployeeRoutes.Select(er => er.RouteId).ToList() ?? [];
        if (routeIds.Count == 0) return [];

        return await _db.Trips
            .Include(t => t.Route)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .Where(t => routeIds.Contains(t.RouteId) && t.TripDate >= from && t.TripDate <= to)
            .OrderByDescending(t => t.TripDate).ThenByDescending(t => t.ScheduledStart)
            .Select(t => MapSummary(t))
            .ToListAsync(ct);
    }

    public async Task<TripActiveDto?> GetActiveTripForEmployeeAsync(int userId, CancellationToken ct)
    {
        var user = await _db.Users
            .Include(u => u.EmployeeRoutes)
            .FirstOrDefaultAsync(u => u.UserId == userId, ct);

        if (user is null) return null;

        var routeIds = user.EmployeeRoutes.Select(er => er.RouteId).ToList();
        if (routeIds.Count == 0) return null;

        var trip = await _db.Trips
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .Where(t => routeIds.Contains(t.RouteId)
                     && (t.Status == TripStatus.InProgress || t.Status == TripStatus.Scheduled))
            .OrderBy(t => t.ScheduledStart)
            .FirstOrDefaultAsync(ct);

        if (trip is null) return null;
        return new TripActiveDto(trip.TripId, trip.Bus.PlateNumber, trip.Driver.FullName, trip.Status, trip.ScheduledStart);
    }

    public async Task<IReadOnlyList<TripSummaryDto>> GetStaleTripsAsync(CancellationToken ct) =>
        await _db.Trips
            .Include(t => t.Route)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .Where(t => t.Status == TripStatus.Stale)
            .OrderBy(t => t.ScheduledStart)
            .Select(t => MapSummary(t))
            .ToListAsync(ct);

    // ── Mutations ─────────────────────────────────────────────────────────────

    public async Task<TripDetailDto> CreateTripAsync(CreateTripRequest request, CancellationToken ct)
    {
        var route = await _db.Routes
            .Include(r => r.RouteStops)
            .FirstOrDefaultAsync(r => r.RouteId == request.RouteId, ct)
            ?? throw new NotFoundException("Route", request.RouteId);

        _ = await _db.Buses.FindAsync([request.BusId], ct)
            ?? throw new NotFoundException("Bus", request.BusId);

        var driver = await _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.UserId == request.DriverId, ct)
            ?? throw new NotFoundException("User", request.DriverId);

        if (driver.Role.RoleName != RoleName.Driver)
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["driverId"] = ["The specified user does not have the Driver role."]
            });

        var duration = _scheduling.CalculateExpectedDuration(route);
        var expectedEnd = request.ScheduledStart + duration;

        var conflictingDriver = await _scheduling.GetConflictingTripForDriverAsync(
            request.DriverId, request.ScheduledStart, expectedEnd, null, ct);
        if (conflictingDriver.HasValue)
            throw new ConflictException(
                $"Driver {request.DriverId} is already assigned to trip {conflictingDriver.Value} during that window.",
                ErrorCodes.ResourceDoubleBooked);

        var conflictingBus = await _scheduling.GetConflictingTripForBusAsync(
            request.BusId, request.ScheduledStart, expectedEnd, null, ct);
        if (conflictingBus.HasValue)
            throw new ConflictException(
                $"Bus {request.BusId} is already assigned to trip {conflictingBus.Value} during that window.",
                ErrorCodes.ResourceDoubleBooked);

        var trip = new Trip
        {
            RouteId = request.RouteId,
            BusId = request.BusId,
            DriverId = request.DriverId,
            TripDate = request.TripDate,
            ScheduledStart = request.ScheduledStart.ToUniversalTime(),
            Status = TripStatus.Scheduled,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Trips.Add(trip);
        await _db.SaveChangesAsync(ct);

        var created = await LoadTripAsync(trip.TripId, ct);
        return MapDetail(created!);
    }

    public async Task<BulkCreateResult> BulkCreateTripsAsync(BulkCreateTripRequest request, CancellationToken ct)
    {
        var route = await _db.Routes
            .Include(r => r.RouteStops)
            .FirstOrDefaultAsync(r => r.RouteId == request.RouteId, ct)
            ?? throw new NotFoundException("Route", request.RouteId);

        _ = await _db.Buses.FindAsync([request.BusId], ct)
            ?? throw new NotFoundException("Bus", request.BusId);

        var driver = await _db.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.UserId == request.DriverId, ct)
            ?? throw new NotFoundException("User", request.DriverId);

        if (driver.Role.RoleName != RoleName.Driver)
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["driverId"] = ["The specified user does not have the Driver role."]
            });

        if (!TimeSpan.TryParse(request.DepartureTime, out var departureTimeOfDay))
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["departureTime"] = [$"'{request.DepartureTime}' is not a valid time."]
            });

        var duration = _scheduling.CalculateExpectedDuration(route);
        var skipDates = request.SkipDates?.ToHashSet() ?? [];
        var skipped = new List<BulkSkipReason>();
        int created = 0;

        for (var date = request.StartDate; date <= request.EndDate; date = date.AddDays(1))
        {
            if (!request.DaysOfWeek.Contains((int)date.DayOfWeek)) continue;
            if (skipDates.Contains(date)) continue;

            var scheduledStart = date.ToDateTime(TimeOnly.FromTimeSpan(departureTimeOfDay), DateTimeKind.Utc);
            var expectedEnd = scheduledStart + duration;

            var conflictDriver = await _scheduling.GetConflictingTripForDriverAsync(
                request.DriverId, scheduledStart, expectedEnd, null, ct);
            if (conflictDriver.HasValue)
            {
                skipped.Add(new BulkSkipReason(date.ToString("yyyy-MM-dd"), "DRIVER_BUSY"));
                continue;
            }

            var conflictBus = await _scheduling.GetConflictingTripForBusAsync(
                request.BusId, scheduledStart, expectedEnd, null, ct);
            if (conflictBus.HasValue)
            {
                skipped.Add(new BulkSkipReason(date.ToString("yyyy-MM-dd"), "BUS_BUSY"));
                continue;
            }

            _db.Trips.Add(new Trip
            {
                RouteId = request.RouteId,
                BusId = request.BusId,
                DriverId = request.DriverId,
                TripDate = date,
                ScheduledStart = scheduledStart,
                Status = TripStatus.Scheduled,
                CreatedAt = DateTime.UtcNow,
            });
            created++;
        }

        await _db.SaveChangesAsync(ct);
        return new BulkCreateResult(created, skipped);
    }

    public async Task<TripDetailDto> UpdateTripAsync(int tripId, UpdateTripRequest request, byte[] rowVersion, CancellationToken ct)
    {
        var trip = await LoadTripAsync(tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (trip.Status != TripStatus.Scheduled)
            throw new ConflictException("Only scheduled trips can be edited.");

        if (!trip.RowVersion!.SequenceEqual(rowVersion))
        {
            var fields = BuildConflictFields(trip, request);
            throw new ConcurrencyConflictException(
                "The trip was modified by another request.",
                Convert.ToBase64String(trip.RowVersion!),
                fields);
        }

        var route = await _db.Routes
            .Include(r => r.RouteStops)
            .FirstOrDefaultAsync(r => r.RouteId == request.RouteId, ct)
            ?? throw new NotFoundException("Route", request.RouteId);

        var duration = _scheduling.CalculateExpectedDuration(route);
        var expectedEnd = request.ScheduledStart + duration;

        var conflictDriver = await _scheduling.GetConflictingTripForDriverAsync(
            request.DriverId, request.ScheduledStart, expectedEnd, tripId, ct);
        if (conflictDriver.HasValue)
            throw new ConflictException(
                $"Driver {request.DriverId} is already assigned to trip {conflictDriver.Value} during that window.",
                ErrorCodes.ResourceDoubleBooked);

        var conflictBus = await _scheduling.GetConflictingTripForBusAsync(
            request.BusId, request.ScheduledStart, expectedEnd, tripId, ct);
        if (conflictBus.HasValue)
            throw new ConflictException(
                $"Bus {request.BusId} is already assigned to trip {conflictBus.Value} during that window.",
                ErrorCodes.ResourceDoubleBooked);

        trip.RouteId = request.RouteId;
        trip.BusId = request.BusId;
        trip.DriverId = request.DriverId;
        trip.TripDate = request.TripDate;
        trip.ScheduledStart = request.ScheduledStart.ToUniversalTime();

        await _db.SaveChangesAsync(ct);
        var updated = await LoadTripAsync(tripId, ct);
        return MapDetail(updated!);
    }

    public async Task CancelTripAsync(int tripId, byte[] rowVersion, int cancelledByUserId, CancellationToken ct)
    {
        var trip = await _db.Trips.FindAsync([tripId], ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (trip.Status != TripStatus.Scheduled)
            throw new ConflictException("Only scheduled trips can be cancelled.");

        if (!trip.RowVersion!.SequenceEqual(rowVersion))
            throw new ConcurrencyConflictException(
                "The trip was modified by another request.",
                Convert.ToBase64String(trip.RowVersion!),
                []);

        trip.Status = TripStatus.Cancelled;
        await _db.SaveChangesAsync(ct);

        var recipients = await _db.EmployeeRoutes
            .Where(er => er.RouteId == trip.RouteId)
            .Select(er => er.UserId)
            .Distinct()
            .ToListAsync(ct);
        await _notifications.NotifyUsersAsync(
            recipients, NotificationType.Reminder,
            "Trip cancelled", "A scheduled trip on your route has been cancelled.",
            "Trip", tripId, ct);
    }

    public async Task<TripStartedDto> StartTripAsync(
        int tripId, StartTripRequest request, int startedByUserId, string? idempotencyKey, CancellationToken ct)
    {
        var trip = await _db.Trips
            .Include(t => t.Route)
                .ThenInclude(r => r.RouteStops)
                    .ThenInclude(rs => rs.Stop)
            .FirstOrDefaultAsync(t => t.TripId == tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        // Hard Rule 5: verify ownership separately — a driver may only start their own trip
        if (trip.DriverId != startedByUserId)
        {
            // Allow admins (those without a driver role) to start on behalf; check is by trip ownership
            var caller = await _db.Users.Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.UserId == startedByUserId, ct);
            if (caller?.Role.RoleName == RoleName.Driver)
                throw new ForbiddenException("You can only start your own trip.");
        }

        // Idempotent: same driver re-calling start returns current state
        if (trip.Status == TripStatus.InProgress && trip.DriverId == startedByUserId)
            return BuildStartedDto(trip);

        if (trip.Status == TripStatus.InProgress)
            throw new ConflictException("This trip has already been started.", ErrorCodes.TripAlreadyStarted);

        if (trip.Status != TripStatus.Scheduled)
            throw new ConflictException($"Trip is {trip.Status}, cannot be started.", ErrorCodes.TripNotScheduled);

        var now = DateTime.UtcNow;
        var deviceTime = request.StartedAt.ToUniversalTime();
        if (deviceTime > now.AddMinutes(10))
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["startedAt"] = ["Device timestamp is more than 10 minutes ahead of server time."]
            });

        trip.Status = TripStatus.InProgress;
        trip.ActualStart = deviceTime;
        trip.StartedBy = startedByUserId;

        var bus = await _db.Buses.FindAsync([trip.BusId], ct)
            ?? throw new NotFoundException("Bus", trip.BusId);
        bus.Status = BusStatus.OnTrip;

        await _db.SaveChangesAsync(ct);

        var recipients = await _db.EmployeeRoutes
            .Where(er => er.RouteId == trip.RouteId)
            .Select(er => er.UserId)
            .Distinct()
            .ToListAsync(ct);
        await _notifications.NotifyUsersAsync(
            recipients, NotificationType.Reminder,
            "Your bus has started", $"Bus {bus.PlateNumber} has started its trip.",
            "Trip", tripId, ct);

        var delayMins = trip.ActualStart.HasValue
            ? Math.Max(0, (trip.ActualStart.Value - trip.ScheduledStart).TotalMinutes)
            : 0;
        _ = _hub.SendTripStartedAsync(tripId, new TripStartedPayload(
            tripId, trip.RouteId, trip.ActualStart!.Value, delayMins), ct);

        return BuildStartedDto(trip);
    }

    public async Task<TripDetailDto> EndTripAsync(int tripId, EndTripRequest request, int endedByUserId, CancellationToken ct)
    {
        var trip = await LoadTripAsync(tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (trip.Status != TripStatus.InProgress && trip.Status != TripStatus.Stale)
            throw new ConflictException(
                $"Trip is {trip.Status}, cannot be ended.",
                trip.Status == TripStatus.Completed ? ErrorCodes.TripAlreadyEnded : ErrorCodes.TripNotInProgress);

        trip.Status = TripStatus.Completed;
        trip.ActualEnd = request.EndedAt.ToUniversalTime();
        trip.EndedBy = endedByUserId;

        var bus = await _db.Buses.FindAsync([trip.BusId], ct)
            ?? throw new NotFoundException("Bus", trip.BusId);
        bus.Status = BusStatus.Available;

        await _db.SaveChangesAsync(ct);

        _ = _hub.SendTripEndedAsync(tripId, new TripEndedPayload(
            tripId, trip.ActualEnd!.Value, 0), ct);

        var ended = await LoadTripAsync(tripId, ct);
        return MapDetail(ended!);
    }

    public async Task<TripDetailDto> ReplaceTripAsync(int tripId, ReplaceTripRequest request, CancellationToken ct)
    {
        var original = await LoadTripAsync(tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (original.Status != TripStatus.InProgress && original.Status != TripStatus.Scheduled)
            throw new ConflictException("Only InProgress or Scheduled trips can be replaced.");

        var replacementBus = await _db.Buses.FindAsync([request.BusId], ct)
            ?? throw new NotFoundException("Bus", request.BusId);

        if (replacementBus.Status != BusStatus.Available)
            throw new ConflictException("The replacement bus is not available.", ErrorCodes.BusUnavailable);

        _ = await _db.Users.FindAsync([request.DriverId], ct)
            ?? throw new NotFoundException("User", request.DriverId);

        // If an incident is supplied, verify it belongs to this trip.
        if (request.IncidentId.HasValue)
        {
            var incidentExists = await _db.Incidents.AnyAsync(
                i => i.IncidentId == request.IncidentId.Value && i.TripId == tripId, ct);
            if (!incidentExists)
                throw new NotFoundException("Incident", request.IncidentId.Value);
        }

        var newTrip = new Trip
        {
            RouteId = original.RouteId,
            BusId = request.BusId,
            DriverId = request.DriverId,
            TripDate = original.TripDate,
            ScheduledStart = original.ScheduledStart,
            Status = TripStatus.Scheduled,
            ReplacedTripId = tripId,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Trips.Add(newTrip);

        original.Status = TripStatus.Cancelled;
        replacementBus.Status = BusStatus.OnTrip;

        // Release original bus if it was OnTrip
        var originalBus = await _db.Buses.FindAsync([original.BusId], ct);
        if (originalBus?.Status == BusStatus.OnTrip)
            originalBus.Status = BusStatus.Available;

        await _db.SaveChangesAsync(ct);

        // Filtering to employees whose stop has not yet been reached requires TripStopArrivals
        // (Phase 7) — until then, every employee on the route is notified.
        var recipients = await _db.EmployeeRoutes
            .Where(er => er.RouteId == original.RouteId)
            .Select(er => er.UserId)
            .Distinct()
            .ToListAsync(ct);
        await _notifications.NotifyUsersAsync(
            recipients, NotificationType.Reminder,
            "Bus replaced", $"Your bus has been replaced due to: {request.Reason}",
            "Trip", newTrip.TripId, ct);

        _ = _hub.SendTripReplacedAsync(tripId, newTrip.TripId,
            new TripReplacedPayload(tripId, newTrip.TripId, request.Reason), ct);

        var created = await LoadTripAsync(newTrip.TripId, ct);
        return MapDetail(created!);
    }

    public async Task<TripDetailDto> ForceEndTripAsync(int tripId, ForceEndTripRequest request, int endedByUserId, CancellationToken ct)
    {
        var trip = await LoadTripAsync(tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        if (trip.Status != TripStatus.InProgress && trip.Status != TripStatus.Stale)
            throw new ConflictException(
                "Only InProgress or Stale trips can be force-ended.",
                ErrorCodes.TripNotInProgress);

        trip.Status = TripStatus.Completed;
        trip.ActualEnd = request.ActualEnd.ToUniversalTime();
        trip.EndedBy = endedByUserId;

        var bus = await _db.Buses.FindAsync([trip.BusId], ct)
            ?? throw new NotFoundException("Bus", trip.BusId);
        bus.Status = BusStatus.Available;

        await _db.SaveChangesAsync(ct);
        var ended = await LoadTripAsync(tripId, ct);
        return MapDetail(ended!);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private Task<Trip?> LoadTripAsync(int tripId, CancellationToken ct) =>
        _db.Trips
            .Include(t => t.Route)
                .ThenInclude(r => r.RouteStops)
                    .ThenInclude(rs => rs.Stop)
            .Include(t => t.Bus)
            .Include(t => t.Driver)
            .FirstOrDefaultAsync(t => t.TripId == tripId, ct);

    private static TripSummaryDto MapSummary(Trip t) => new(
        t.TripId, t.RouteId, t.Route.RouteName,
        t.BusId, t.Bus.PlateNumber,
        t.DriverId, t.Driver.FullName,
        t.TripDate, t.ScheduledStart, t.ActualStart, t.ActualEnd, t.Status);

    private static TripDetailDto MapDetail(Trip t) => new(
        t.TripId, t.RouteId, t.Route.RouteName,
        t.BusId, t.Bus.PlateNumber,
        t.DriverId, t.Driver.FullName,
        t.TripDate, t.ScheduledStart, t.ActualStart, t.ActualEnd, t.Status,
        t.ReplacedTripId,
        Convert.ToBase64String(t.RowVersion!));

    private static TripStartedDto BuildStartedDto(Trip trip) => new(
        trip.TripId,
        trip.Status,
        trip.ActualStart!.Value,
        (int)(trip.ActualStart!.Value - trip.ScheduledStart).TotalMinutes,
        $"trip-{trip.TripId}",
        trip.Route.RouteStops
            .OrderBy(rs => rs.StopOrder)
            .Select(rs => new TripStopInfo(
                rs.StopId, rs.StopOrder,
                rs.Stop.Latitude, rs.Stop.Longitude, rs.Stop.GeofenceRadius))
            .ToList());

    private static IReadOnlyList<ConflictField> BuildConflictFields(Trip current, UpdateTripRequest submitted)
    {
        var fields = new List<ConflictField>();
        if (current.RouteId != submitted.RouteId)
            fields.Add(new ConflictField("routeId", submitted.RouteId, current.RouteId));
        if (current.BusId != submitted.BusId)
            fields.Add(new ConflictField("busId", submitted.BusId, current.BusId));
        if (current.DriverId != submitted.DriverId)
            fields.Add(new ConflictField("driverId", submitted.DriverId, current.DriverId));
        if (current.ScheduledStart != submitted.ScheduledStart.ToUniversalTime())
            fields.Add(new ConflictField("scheduledStart", submitted.ScheduledStart, current.ScheduledStart));
        return fields;
    }

}
