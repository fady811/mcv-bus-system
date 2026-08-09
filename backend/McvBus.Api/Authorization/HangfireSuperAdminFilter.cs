using Hangfire.Annotations;
using Hangfire.Dashboard;
using McvBus.Domain.Constants;

namespace McvBus.Api.Authorization;

public class HangfireSuperAdminFilter : IDashboardAuthorizationFilter
{
    public bool Authorize([NotNull] DashboardContext context)
    {
        var http = context.GetHttpContext();
        return http.User.Identity?.IsAuthenticated == true
            && http.User.FindFirst("role")?.Value == RoleName.SuperAdmin;
    }
}
