using System.IdentityModel.Tokens.Jwt;
using McvBus.Application.Options;
using McvBus.Application.Services;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using Microsoft.Extensions.Options;

namespace McvBus.Tests.Unit;

public class TokenServiceTests
{
    private static readonly JwtOptions TestOptions = new()
    {
        Issuer = "test-issuer",
        Audience = "test-audience",
        SecretKey = "super-secret-key-that-is-at-least-32-chars-long!",
        AccessTokenMinutes = 5,
        RefreshTokenDays = 30,
    };

    private readonly TokenService _service = new(Options.Create(TestOptions));

    private static User MakeUser(string role = RoleName.Employee) => new()
    {
        UserId = 42,
        EmployeeNumber = "EMP001",
        FullName = "Test User",
        Role = new Role { RoleId = 4, RoleName = role },
    };

    [Fact]
    public void GenerateAccessToken_ContainsExpectedClaims()
    {
        var permissions = new[] { PermissionKeys.ViewReports, PermissionKeys.ViewLiveMap };
        var token = _service.GenerateAccessToken(MakeUser(), permissions);

        var handler = new JwtSecurityTokenHandler();
        var jwt = handler.ReadJwtToken(token);

        Assert.Equal("42", jwt.Subject);
        Assert.Equal(TestOptions.Issuer, jwt.Issuer);
        Assert.Equal(TestOptions.Audience, jwt.Audiences.Single());
        Assert.Equal(RoleName.Employee, jwt.Claims.Single(c => c.Type == "role").Value);
        var permClaims = jwt.Claims.Where(c => c.Type == "perm").Select(c => c.Value).ToList();
        Assert.Contains(PermissionKeys.ViewReports, permClaims);
        Assert.Contains(PermissionKeys.ViewLiveMap, permClaims);
    }

    [Fact]
    public void GenerateAccessToken_ExpiresInFiveMinutes()
    {
        var token = _service.GenerateAccessToken(MakeUser(), []);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);

        var delta = jwt.ValidTo - DateTime.UtcNow;
        Assert.True(delta.TotalSeconds > 0 && delta.TotalSeconds <= 300 + 5);
    }

    [Fact]
    public void GenerateRefreshToken_IsUnique()
    {
        var a = _service.GenerateRefreshToken();
        var b = _service.GenerateRefreshToken();
        Assert.NotEqual(a, b);
    }

    [Fact]
    public void HashRefreshToken_SameInput_SameHash()
    {
        var raw = _service.GenerateRefreshToken();
        Assert.Equal(_service.HashRefreshToken(raw), _service.HashRefreshToken(raw));
    }

    [Fact]
    public void HashRefreshToken_DifferentInput_DifferentHash()
    {
        var a = _service.HashRefreshToken("tokenA");
        var b = _service.HashRefreshToken("tokenB");
        Assert.NotEqual(a, b);
    }
}
