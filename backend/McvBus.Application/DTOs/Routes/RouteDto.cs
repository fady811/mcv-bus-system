namespace McvBus.Application.DTOs.Routes;

public record RouteSummaryDto(int RouteId, string RouteName, byte Direction, bool IsActive);

public record RouteDetailDto(
    int RouteId,
    string RouteName,
    byte Direction,
    bool IsActive,
    IReadOnlyList<RouteStopDto> Stops
);
