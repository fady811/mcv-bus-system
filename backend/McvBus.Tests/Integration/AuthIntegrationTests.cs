using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using McvBus.Application.DTOs.Auth;
using McvBus.Application.Services;
using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace McvBus.Tests.Integration;

[Trait("Category", "Integration")]
public class AuthIntegrationTests : IClassFixture<McvBusTestFactory>, IAsyncLifetime
{
    private readonly McvBusTestFactory _factory;
    private readonly HttpClient _client;

    private const string TestEmployeeNumber = "TEST-INT-001";
    private const string TestPassword = "TestPass123!";

    public AuthIntegrationTests(McvBusTestFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    public async Task InitializeAsync()
    {
        using var db = _factory.CreateDbContext();
        await db.Database.MigrateAsync();

        var existing = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmployeeNumber == TestEmployeeNumber);
        if (existing is not null)
        {
            db.Users.Remove(existing);
            await db.SaveChangesAsync();
        }

        var hasher = new PasswordHasher();
        db.Users.Add(new User
        {
            EmployeeNumber = TestEmployeeNumber,
            FullName = "Integration Test User",
            PasswordHash = hasher.Hash(TestPassword),
            RoleId = 4, // Employee
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync();
    }

    public async Task DisposeAsync()
    {
        using var db = _factory.CreateDbContext();
        // Also remove refresh tokens created during tests
        var user = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmployeeNumber == TestEmployeeNumber);
        if (user is not null)
        {
            var tokens = await db.RefreshTokens.Where(t => t.UserId == user.UserId).ToListAsync();
            db.RefreshTokens.RemoveRange(tokens);
            db.Users.Remove(user);
            await db.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task Login_ThenAccessProtectedEndpoint_Succeeds()
    {
        var loginResp = await _client.PostAsJsonAsync("/api/v1/auth/login",
            new { employeeNumber = TestEmployeeNumber, password = TestPassword });

        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var login = await loginResp.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.NotNull(login?.AccessToken);

        using var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", login.AccessToken);

        var meResp = await authedClient.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

        var me = await meResp.Content.ReadFromJsonAsync<UserDto>();
        Assert.Equal(TestEmployeeNumber, me?.EmployeeNumber);
    }

    [Fact]
    public async Task ExpiredAccessToken_Returns401()
    {
        var expiredToken = BuildExpiredToken();
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", expiredToken);

        var resp = await _client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
    }

    [Fact]
    public async Task RefreshRotation_ConsumedToken_Returns401()
    {
        var loginResp = await _client.PostAsJsonAsync("/api/v1/auth/login",
            new { employeeNumber = TestEmployeeNumber, password = TestPassword });
        var login = await loginResp.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.NotNull(login);

        // First refresh — valid
        var firstRefreshResp = await _client.PostAsJsonAsync("/api/v1/auth/refresh",
            new { refreshToken = login.RefreshToken });
        Assert.Equal(HttpStatusCode.OK, firstRefreshResp.StatusCode);

        // Replay the original refresh token — should be 401 (reuse detection)
        var replayResp = await _client.PostAsJsonAsync("/api/v1/auth/refresh",
            new { refreshToken = login.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, replayResp.StatusCode);
    }

    private static string BuildExpiredToken()
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(McvBusTestFactory.TestJwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: "McvBusApi",
            audience: "McvBusClients",
            claims: [new Claim(JwtRegisteredClaimNames.Sub, "0"), new Claim("role", "Employee")],
            notBefore: DateTime.UtcNow.AddHours(-2),
            expires: DateTime.UtcNow.AddHours(-1),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
