using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;

namespace McvBus.Api.Authorization;

public class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        PermissionRequirement requirement)
    {
        // SuperAdmin bypasses every permission check
        if (context.User.HasClaim("role", RoleName.SuperAdmin))
        {
            context.Succeed(requirement);
            return Task.CompletedTask;
        }

        if (context.User.HasClaim("perm", requirement.PermissionKey))
            context.Succeed(requirement);

        return Task.CompletedTask;
    }
}
