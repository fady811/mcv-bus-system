using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Trips;

public record TripSummaryDto(
    int TripId,
    int RouteId,
    string RouteName,
    int BusId,
    string BusPlate,
    int DriverId,
    string DriverName,
    DateOnly TripDate,
    DateTime ScheduledStart,
    DateTime? ActualStart,
    DateTime? ActualEnd,
    TripStatus Status
);

public record TripStopInfo(int StopId, int StopOrder, decimal Latitude, decimal Longitude, int GeofenceRadius);

public record TripDetailDto(
    int TripId,
    int RouteId,
    string RouteName,
    int BusId,
    string BusPlate,
    int DriverId,
    string DriverName,
    DateOnly TripDate,
    DateTime ScheduledStart,
    DateTime? ActualStart,
    DateTime? ActualEnd,
    TripStatus Status,
    int? ReplacedTripId,
    string RowVersion
);

public record TripActiveDto(
    int TripId,
    string BusPlate,
    string DriverName,
    TripStatus Status,
    DateTime ScheduledStart
);

public record TripStartedDto(
    int TripId,
    TripStatus Status,
    DateTime ActualStart,
    int DelayMinutes,
    string HubGroup,
    IReadOnlyList<TripStopInfo> Stops
);

// ── Request DTOs ─────────────────────────────────────────────────────────────

public record CreateTripRequest(
    int RouteId,
    int BusId,
    int DriverId,
    DateOnly TripDate,
    DateTime ScheduledStart
);

public record UpdateTripRequest(
    int RouteId,
    int BusId,
    int DriverId,
    DateOnly TripDate,
    DateTime ScheduledStart
);

public record BulkCreateTripRequest(
    int RouteId,
    int BusId,
    int DriverId,
    DateOnly StartDate,
    DateOnly EndDate,
    IReadOnlyList<int> DaysOfWeek,
    string DepartureTime,
    IReadOnlyList<DateOnly>? SkipDates
);

public record BulkCreateResult(int Created, IReadOnlyList<BulkSkipReason> Skipped);
public record BulkSkipReason(string Date, string Reason);

public record StartTripRequest(
    decimal Latitude,
    decimal Longitude,
    DateTime StartedAt
);

public record EndTripRequest(
    decimal Latitude,
    decimal Longitude,
    DateTime EndedAt
);

public record ReplaceTripRequest(
    int BusId,
    int DriverId,
    string Reason,
    int? IncidentId
);

public record ForceEndTripRequest(
    string Reason,
    DateTime ActualEnd
);

// ── Query DTOs ───────────────────────────────────────────────────────────────

public record TripListQuery(
    DateOnly? Date,
    DateOnly? From,
    DateOnly? To,
    int? RouteId,
    int? DriverId,
    int? BusId,
    TripStatus? Status,
    int Page = 1,
    int PageSize = 20
);
