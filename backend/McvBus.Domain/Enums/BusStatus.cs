namespace McvBus.Domain.Enums;

public enum BusStatus : byte
{
    Available      = 0,
    OnTrip         = 1,
    Maintenance    = 2,
    OutOfService   = 3,
}
