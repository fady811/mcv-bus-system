using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class TripMonitoring
{
    public int TripId { get; set; }
    public DateTime? LastLocationAt { get; set; }
    public HeartbeatStatus HeartbeatStatus { get; set; } = HeartbeatStatus.Healthy;
    public DateTime? StaleSince { get; set; }
    public DateTime? AdminNotifiedAt { get; set; }
    public int CheckCount { get; set; }

    public Trip Trip { get; set; } = null!;
}
