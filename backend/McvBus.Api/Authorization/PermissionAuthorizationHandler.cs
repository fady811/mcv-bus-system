using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;

namespace McvBus.Api.Authorization;

public class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        PermissionRequirement requirement)
    {
        // SuperAdmin bypasses every permission check.
        // Must check both claim types: the JWT is issued with a short "role"
        // claim, but the default inbound claim mapping on AddJwtBearer() (see
        // Program.cs — MapInboundClaims is not disabled) silently rewrites it
        // to the long ClaimTypes.Role URI before it reaches here. The
        // Role:* policies in Program.cs already check both for this reason.
        if (context.User.HasClaim("role", RoleName.SuperAdmin) ||
            context.User.HasClaim(System.Security.Claims.ClaimTypes.Role, RoleName.SuperAdmin))
        {
            context.Succeed(requirement);
            return Task.CompletedTask;
        }

        if (context.User.HasClaim("perm", requirement.PermissionKey))
            context.Succeed(requirement);

        return Task.CompletedTask;
    }
}
