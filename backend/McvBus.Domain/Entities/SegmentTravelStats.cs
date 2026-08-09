namespace McvBus.Domain.Entities;

public class SegmentTravelStats
{
    public int FromStopId { get; set; }
    public int ToStopId { get; set; }
    public byte DayOfWeek { get; set; }
    public byte HourSlot { get; set; }
    public decimal AvgMinutes { get; set; }
    public decimal? P85Minutes { get; set; }
    public int SampleCount { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Stop FromStop { get; set; } = null!;
    public Stop ToStop { get; set; } = null!;
}
