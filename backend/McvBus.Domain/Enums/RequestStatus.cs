namespace McvBus.Domain.Enums;

public enum RequestStatus : byte
{
    Pending   = 0,
    Approved  = 1,
    Rejected  = 2,
    Cancelled = 3,
}
