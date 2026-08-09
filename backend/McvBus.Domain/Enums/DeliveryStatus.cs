namespace McvBus.Domain.Enums;

public enum DeliveryStatus : byte
{
    Pending   = 0,
    Sent      = 1,
    Delivered = 2,
    Failed    = 3,
}
