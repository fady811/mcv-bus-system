namespace McvBus.Domain.Entities;

public class TripRating
{
    public int RatingId { get; set; }
    public int TripId { get; set; }
    public int UserId { get; set; }
    public byte TripRatingValue { get; set; }
    public byte DriverRatingValue { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }

    public Trip Trip { get; set; } = null!;
    public User User { get; set; } = null!;
}
