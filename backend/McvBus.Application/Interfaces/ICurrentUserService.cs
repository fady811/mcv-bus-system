namespace McvBus.Application.Interfaces;

public interface ICurrentUserService
{
    int UserId { get; }
    string Role { get; }
    IReadOnlyList<string> Permissions { get; }
    string? IpAddress { get; }
    bool IsAuthenticated { get; }
}
