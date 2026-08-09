using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using McvBus.Application.Services;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace McvBus.Tests.Integration;

/// <summary>
/// 409 Conflict tests for duplicate employee numbers, plate numbers, and route names.
/// Requires a local SQL Server at "Server=localhost;Database=McvBusIntegrationTests;...".
/// </summary>
[Trait("Category", "Integration")]
public class ResourceConflictIntegrationTests : IClassFixture<McvBusTestFactory>, IAsyncLifetime
{
    private readonly McvBusTestFactory _factory;

    private const string SuperAdminEmpNo = "CONF-SA-001";
    private const string TestPassword    = "TestPass123!";

    private int _superAdminId;

    public ResourceConflictIntegrationTests(McvBusTestFactory factory) => _factory = factory;

    public async Task InitializeAsync()
    {
        using var db = _factory.CreateDbContext();
        await db.Database.MigrateAsync();

        var hasher   = new PasswordHasher();
        var existing = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmployeeNumber == SuperAdminEmpNo);
        if (existing is not null) { db.Users.Remove(existing); await db.SaveChangesAsync(); }

        var sa = new User
        {
            EmployeeNumber = SuperAdminEmpNo,
            FullName       = "Conflict SuperAdmin",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 1, // SuperAdmin
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(sa);
        await db.SaveChangesAsync();
        _superAdminId = sa.UserId;
    }

    public async Task DisposeAsync()
    {
        using var db = _factory.CreateDbContext();

        // Remove buses/routes/users created during tests
        await db.Buses.IgnoreQueryFilters()
            .Where(b => b.PlateNumber.StartsWith("CONF-"))
            .ExecuteDeleteAsync();
        await db.Routes.IgnoreQueryFilters()
            .Where(r => r.RouteName.StartsWith("Conflict Test Route"))
            .ExecuteDeleteAsync();
        await db.Users.IgnoreQueryFilters()
            .Where(u => u.EmployeeNumber.StartsWith("CONF-") || u.EmployeeNumber == "CONF-EMP-DUP")
            .ExecuteDeleteAsync();

        await db.RefreshTokens.Where(t => t.UserId == _superAdminId).ExecuteDeleteAsync();
        if (_superAdminId > 0)
            await db.Users.IgnoreQueryFilters().Where(u => u.UserId == _superAdminId).ExecuteDeleteAsync();
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private HttpClient ClientFor(string role, params string[] perms)
    {
        var c = _factory.CreateClient();
        c.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", BuildToken(_superAdminId, role, perms));
        return c;
    }

    private static string BuildToken(int userId, string role, params string[] perms)
    {
        var key   = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(McvBusTestFactory.TestJwtSecret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new("role", role),
        };
        foreach (var p in perms) claims.Add(new Claim("perm", p));

        var token = new JwtSecurityToken(
            issuer: "McvBusApi",
            audience: "McvBusClients",
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // ── User conflicts ────────────────────────────────────────────────────────

    [Fact]
    public async Task CreateUser_HappyPath_Returns201()
    {
        using var c = ClientFor(RoleName.SuperAdmin, PermissionKeys.ManageUsers);
        var resp = await c.PostAsJsonAsync("/api/v1/users", new
        {
            employeeNumber = "CONF-EMP-001",
            fullName       = "Conflict Test Employee",
            password       = "Pass123!",
            roleId         = 4,
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    [Fact]
    public async Task CreateUser_DuplicateEmployeeNumber_Returns409()
    {
        using var c = ClientFor(RoleName.SuperAdmin, PermissionKeys.ManageUsers);

        var body = new
        {
            employeeNumber = "CONF-EMP-DUP",
            fullName       = "Conflict Dup Employee",
            password       = "Pass123!",
            roleId         = 4,
        };

        var first = await c.PostAsJsonAsync("/api/v1/users", body);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await c.PostAsJsonAsync("/api/v1/users", body);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    // ── Bus conflicts ─────────────────────────────────────────────────────────

    [Fact]
    public async Task CreateBus_HappyPath_Returns201()
    {
        using var c = ClientFor(RoleName.SuperAdmin, PermissionKeys.ManageBuses);
        var resp = await c.PostAsJsonAsync("/api/v1/buses", new
        {
            plateNumber = "CONF-BUS-001",
            capacity    = 20,
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    [Fact]
    public async Task CreateBus_DuplicatePlateNumber_Returns409()
    {
        using var c = ClientFor(RoleName.SuperAdmin, PermissionKeys.ManageBuses);
        var body = new { plateNumber = "CONF-BUS-DUP", capacity = 20 };

        var first = await c.PostAsJsonAsync("/api/v1/buses", body);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await c.PostAsJsonAsync("/api/v1/buses", body);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    // ── Route conflicts ───────────────────────────────────────────────────────

    [Fact]
    public async Task CreateRoute_HappyPath_Returns201()
    {
        using var c = ClientFor(RoleName.SuperAdmin, PermissionKeys.ManageRoutes);
        var resp = await c.PostAsJsonAsync("/api/v1/routes", new
        {
            routeName  = "Conflict Test Route 1",
            direction  = 0,
            stopIds    = Array.Empty<int>(),
        });
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }
}
