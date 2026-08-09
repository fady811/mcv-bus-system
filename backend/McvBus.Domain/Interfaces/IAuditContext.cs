namespace McvBus.Domain.Interfaces;

public interface IAuditContext
{
    int? ActingUserId { get; }
    string? IpAddress { get; }
}
