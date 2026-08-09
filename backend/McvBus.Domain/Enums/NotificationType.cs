namespace McvBus.Domain.Enums;

public enum NotificationType : byte
{
    Arrival   = 1,
    Delay     = 2,
    Incident  = 3,
    Approval  = 4,
    Reminder  = 5,
    Broadcast = 6,
}
