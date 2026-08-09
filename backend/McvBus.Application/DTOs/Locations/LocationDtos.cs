namespace McvBus.Application.DTOs.Locations;

public record LocationPointRequest(
    string ClientPointId,
    decimal Latitude,
    decimal Longitude,
    decimal? Speed,
    decimal? Heading,
    decimal? AccuracyMeters,
    byte? BatteryLevel,
    DateTime RecordedAt
);

public record LocationBatchRequest(IReadOnlyList<LocationPointRequest> Points);

public record GeofenceEventDto(int StopId, string Event, DateTime At);

public record LocationBatchResponse(
    int Accepted,
    int Duplicates,
    int Rejected,
    IReadOnlyList<GeofenceEventDto> GeofenceEvents
);

public record TripLocationDto(
    long LocationId,
    string ClientPointId,
    decimal Latitude,
    decimal Longitude,
    decimal? Speed,
    decimal? Heading,
    decimal? AccuracyMeters,
    byte? BatteryLevel,
    DateTime RecordedAt
);

public record LiveTripDto(
    int TripId,
    int RouteId,
    string RouteName,
    string BusPlate,
    string DriverName,
    int DelayMinutes,
    TripLocationDto? LatestPosition
);
