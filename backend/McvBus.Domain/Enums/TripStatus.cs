namespace McvBus.Domain.Enums;

public enum TripStatus : byte
{
    Scheduled  = 0,
    InProgress = 1,
    Completed  = 2,
    Cancelled  = 3,
    Stale      = 4,
}
