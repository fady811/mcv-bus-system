using System.Security.Claims;
using McvBus.Api.Authorization;
using McvBus.Domain.Constants;
using Microsoft.AspNetCore.Authorization;

namespace McvBus.Tests.Unit;

public class PermissionPolicyTests
{
    private readonly PermissionAuthorizationHandler _handler = new();

    private static AuthorizationHandlerContext MakeContext(
        PermissionRequirement requirement,
        params Claim[] claims)
    {
        var identity = new ClaimsIdentity(claims, "test");
        var user = new ClaimsPrincipal(identity);
        return new AuthorizationHandlerContext([requirement], user, null);
    }

    [Fact]
    public async Task UserWithPermission_Succeeds()
    {
        var req = new PermissionRequirement(PermissionKeys.ViewReports);
        var ctx = MakeContext(req,
            new Claim("role", RoleName.Admin),
            new Claim("perm", PermissionKeys.ViewReports));

        await _handler.HandleAsync(ctx);

        Assert.True(ctx.HasSucceeded);
    }

    [Fact]
    public async Task UserWithoutPermission_DoesNotSucceed()
    {
        var req = new PermissionRequirement(PermissionKeys.ManageUsers);
        var ctx = MakeContext(req,
            new Claim("role", RoleName.Admin),
            new Claim("perm", PermissionKeys.ViewReports));

        await _handler.HandleAsync(ctx);

        Assert.False(ctx.HasSucceeded);
    }

    [Fact]
    public async Task SuperAdmin_PassesEveryPolicy()
    {
        foreach (var key in PermissionKeys.All)
        {
            var req = new PermissionRequirement(key);
            var ctx = MakeContext(req, new Claim("role", RoleName.SuperAdmin));

            await _handler.HandleAsync(ctx);

            Assert.True(ctx.HasSucceeded, $"SuperAdmin should pass policy for {key}");
        }
    }
}
