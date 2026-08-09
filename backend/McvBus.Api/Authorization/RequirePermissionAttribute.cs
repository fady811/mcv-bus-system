using Microsoft.AspNetCore.Authorization;

namespace McvBus.Api.Authorization;

public class RequirePermissionAttribute : AuthorizeAttribute
{
    public RequirePermissionAttribute(string permissionKey)
        : base(policy: $"Perm:{permissionKey}") { }
}
