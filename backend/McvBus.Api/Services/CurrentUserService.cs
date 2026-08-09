using System.Security.Claims;
using McvBus.Application.Interfaces;
using McvBus.Domain.Interfaces;

namespace McvBus.Api.Services;

public class CurrentUserService : ICurrentUserService, IAuditContext
{
    private readonly IHttpContextAccessor _http;

    public CurrentUserService(IHttpContextAccessor http) => _http = http;

    private ClaimsPrincipal? User => _http.HttpContext?.User;

    public bool IsAuthenticated => User?.Identity?.IsAuthenticated == true;

    public int UserId
    {
        get
        {
            var claim = User?.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? User?.FindFirstValue("sub");
            return int.TryParse(claim, out var id) ? id : 0;
        }
    }

    public string Role => User?.FindFirstValue(ClaimTypes.Role)
                       ?? User?.FindFirstValue("role")
                       ?? string.Empty;

    public IReadOnlyList<string> Permissions =>
        User?.FindAll("perm").Select(c => c.Value).ToList() ?? [];

    public string? IpAddress =>
        _http.HttpContext?.Connection.RemoteIpAddress?.ToString();

    // IAuditContext — nullable so system-initiated saves record NULL actor
    public int? ActingUserId => IsAuthenticated ? UserId : null;
}
