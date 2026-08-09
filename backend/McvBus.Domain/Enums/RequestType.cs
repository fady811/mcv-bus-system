namespace McvBus.Domain.Enums;

public enum RequestType : byte
{
    RouteChange          = 1,
    Absence              = 2,
    LateArrival          = 3,
    TemporaryStopChange  = 4,
}
