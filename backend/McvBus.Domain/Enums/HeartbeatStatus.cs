namespace McvBus.Domain.Enums;

public enum HeartbeatStatus : byte
{
    Healthy   = 0,
    Stale     = 1,
    Abandoned = 2,
}
