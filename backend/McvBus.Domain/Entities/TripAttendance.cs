using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class TripAttendance
{
    public int Id { get; set; }
    public int TripId { get; set; }
    public int UserId { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Unknown;

    public Trip Trip { get; set; } = null!;
    public User User { get; set; } = null!;
}
