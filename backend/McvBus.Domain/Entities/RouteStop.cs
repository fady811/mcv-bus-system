namespace McvBus.Domain.Entities;

public class RouteStop
{
    public int RouteStopId { get; set; }
    public int RouteId { get; set; }
    public int StopId { get; set; }
    public int StopOrder { get; set; }
    public TimeSpan ScheduledTime { get; set; }

    public Route Route { get; set; } = null!;
    public Stop Stop { get; set; } = null!;
}
