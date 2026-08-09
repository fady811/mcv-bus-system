namespace McvBus.Domain.Entities;

public class TripLocation
{
    public long LocationId { get; set; }
    public int TripId { get; set; }
    public string ClientPointId { get; set; } = string.Empty;
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public decimal? Speed { get; set; }
    public decimal? Heading { get; set; }
    public decimal? AccuracyMeters { get; set; }
    public byte? BatteryLevel { get; set; }
    public DateTime RecordedAt { get; set; }
    public DateTime ReceivedAt { get; set; }
    public bool IsSynced { get; set; }

    public Trip Trip { get; set; } = null!;
}
