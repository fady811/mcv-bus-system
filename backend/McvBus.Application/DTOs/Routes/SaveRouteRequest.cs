namespace McvBus.Application.DTOs.Routes;

public record SaveRouteRequest(
    string RouteName,
    byte Direction,
    bool IsActive,
    IReadOnlyList<RouteStopItem> Stops
);
