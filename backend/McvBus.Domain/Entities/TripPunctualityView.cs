namespace McvBus.Domain.Entities;

public class TripPunctualityView
{
    public int TripId { get; set; }
    public DateOnly TripDate { get; set; }
    public int RouteId { get; set; }
    public string RouteName { get; set; } = string.Empty;
    public int DriverId { get; set; }
    public string DriverName { get; set; } = string.Empty;
    public DateTime ScheduledStart { get; set; }
    public DateTime? ActualStart { get; set; }
    public int? StartDelayMinutes { get; set; }
    public bool IsOnTime { get; set; }
    public int Status { get; set; }
}
