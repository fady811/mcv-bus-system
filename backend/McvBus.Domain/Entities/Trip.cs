using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class Trip
{
    public int TripId { get; set; }
    public int RouteId { get; set; }
    public int BusId { get; set; }
    public int DriverId { get; set; }
    public DateOnly TripDate { get; set; }
    public DateTime ScheduledStart { get; set; }
    public DateTime? ActualStart { get; set; }
    public DateTime? ActualEnd { get; set; }
    public TripStatus Status { get; set; } = TripStatus.Scheduled;
    public int? StartedBy { get; set; }
    public int? EndedBy { get; set; }
    public int? ReplacedTripId { get; set; }
    public DateTime CreatedAt { get; set; }
    public byte[]? RowVersion { get; set; }

    public Route Route { get; set; } = null!;
    public Bus Bus { get; set; } = null!;
    public User Driver { get; set; } = null!;
    public User? StartedByUser { get; set; }
    public User? EndedByUser { get; set; }
    public Trip? ReplacedTrip { get; set; }
}
