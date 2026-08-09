namespace McvBus.Domain.Entities;

public class RouteChangeRequest
{
    public int RequestId { get; set; }
    public int RequestedRouteId { get; set; }
    public int RequestedStopId { get; set; }

    public Request Request { get; set; } = null!;
    public Route Route { get; set; } = null!;
    public Stop Stop { get; set; } = null!;
}
