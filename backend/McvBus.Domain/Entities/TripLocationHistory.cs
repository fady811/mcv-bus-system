namespace McvBus.Domain.Entities;

public class TripLocationHistory
{
    public long LocationId { get; set; }
    public int TripId { get; set; }
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public decimal? Speed { get; set; }
    public DateTime RecordedAt { get; set; }
}
