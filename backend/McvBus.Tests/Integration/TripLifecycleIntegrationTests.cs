using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using McvBus.Application.Services;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace McvBus.Tests.Integration;

/// <summary>
/// Integration tests for the trip lifecycle: schedule → start → end, authorization, and concurrency.
/// Requires a local SQL Server at the connection string in McvBusTestFactory.
/// </summary>
[Trait("Category", "Integration")]
public class TripLifecycleIntegrationTests : IClassFixture<McvBusTestFactory>, IAsyncLifetime
{
    private readonly McvBusTestFactory _factory;

    private const string AdminEmpNumber   = "LC-ADMIN-001";
    private const string Driver1EmpNumber = "LC-DRV-001";
    private const string Driver2EmpNumber = "LC-DRV-002";
    private const string TestPassword     = "TestPass123!";

    private int _adminUserId;
    private int _driver1UserId;
    private int _driver2UserId;
    private int _routeId;
    private int _busId;
    private int _bus2Id;

    public TripLifecycleIntegrationTests(McvBusTestFactory factory) => _factory = factory;

    public async Task InitializeAsync()
    {
        using var db = _factory.CreateDbContext();
        await db.Database.MigrateAsync();

        var hasher = new PasswordHasher();

        foreach (var empNo in new[] { AdminEmpNumber, Driver1EmpNumber, Driver2EmpNumber })
        {
            var existing = await db.Users.IgnoreQueryFilters()
                .FirstOrDefaultAsync(u => u.EmployeeNumber == empNo);
            if (existing is not null) { db.Users.Remove(existing); await db.SaveChangesAsync(); }
        }

        var admin = new User
        {
            EmployeeNumber = AdminEmpNumber,
            FullName       = "LC Admin",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 2,
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(admin);
        await db.SaveChangesAsync();
        _adminUserId = admin.UserId;

        var driver1 = new User
        {
            EmployeeNumber = Driver1EmpNumber,
            FullName       = "LC Driver 1",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 3,
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(driver1);
        await db.SaveChangesAsync();
        _driver1UserId = driver1.UserId;

        var driver2 = new User
        {
            EmployeeNumber = Driver2EmpNumber,
            FullName       = "LC Driver 2",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 3,
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(driver2);
        await db.SaveChangesAsync();
        _driver2UserId = driver2.UserId;

        var route = new Route
        {
            RouteName = "Integration Test Route (Lifecycle)",
            Direction = 0,
            IsActive  = true,
            CreatedAt = DateTime.UtcNow,
        };
        db.Routes.Add(route);
        await db.SaveChangesAsync();
        _routeId = route.RouteId;

        var bus = new Bus
        {
            PlateNumber = "LC-BUS-001",
            Capacity    = 30,
            Status      = BusStatus.Available,
            CreatedAt   = DateTime.UtcNow,
        };
        db.Buses.Add(bus);
        await db.SaveChangesAsync();
        _busId = bus.BusId;

        var bus2 = new Bus
        {
            PlateNumber = "LC-BUS-002",
            Capacity    = 30,
            Status      = BusStatus.Available,
            CreatedAt   = DateTime.UtcNow,
        };
        db.Buses.Add(bus2);
        await db.SaveChangesAsync();
        _bus2Id = bus2.BusId;
    }

    public async Task DisposeAsync()
    {
        using var db = _factory.CreateDbContext();

        await db.Trips.Where(t => t.RouteId == _routeId).ExecuteDeleteAsync();

        foreach (var busId in new[] { _busId, _bus2Id })
            if (busId > 0) await db.Buses.IgnoreQueryFilters().Where(b => b.BusId == busId).ExecuteDeleteAsync();

        if (_routeId > 0)
            await db.Routes.IgnoreQueryFilters().Where(r => r.RouteId == _routeId).ExecuteDeleteAsync();

        foreach (var id in new[] { _driver2UserId, _driver1UserId, _adminUserId })
        {
            if (id == 0) continue;
            await db.RefreshTokens.Where(t => t.UserId == id).ExecuteDeleteAsync();
            await db.AdminPermissions.Where(p => p.UserId == id).ExecuteDeleteAsync();
            await db.Users.IgnoreQueryFilters().Where(u => u.UserId == id).ExecuteDeleteAsync();
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private HttpClient AdminClient() =>
        ClientWith(_adminUserId, RoleName.Admin, PermissionKeys.ScheduleTrips, PermissionKeys.ViewLiveMap);

    private HttpClient DriverClient(int driverUserId) =>
        ClientWith(driverUserId, RoleName.Driver);

    private HttpClient ClientWith(int userId, string role, params string[] perms)
    {
        var c = _factory.CreateClient();
        c.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", BuildToken(userId, role, perms));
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

    private object TripBody(int driverId, DateTime start) => new
    {
        routeId        = _routeId,
        busId          = _busId,
        driverId,
        tripDate       = DateOnly.FromDateTime(start).ToString("yyyy-MM-dd"),
        scheduledStart = start.ToString("o"),
    };

    private static object StartBody() => new
    {
        latitude  = 30.0444m,
        longitude = 31.2357m,
        startedAt = DateTime.UtcNow.ToString("o"),
    };

    private static object EndBody() => new
    {
        latitude = 30.0444m,
        longitude = 31.2357m,
        endedAt  = DateTime.UtcNow.ToString("o"),
    };

    // ── Tests ─────────────────────────────────────────────────────────────────

    [Fact]
    public async Task FullLifecycle_Scheduled_Started_Ended_ReturnsExpectedStatuses()
    {
        using var admin  = AdminClient();
        using var driver = DriverClient(_driver1UserId);

        var start = DateTime.UtcNow.Date.AddDays(1).AddHours(6);

        // Schedule
        var createResp = await admin.PostAsJsonAsync("/api/v1/trips", TripBody(_driver1UserId, start));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var created = await createResp.Content.ReadFromJsonAsync<JsonElement>();
        var tripId = created.GetProperty("tripId").GetInt32();

        // Start (assigned driver)
        var startResp = await driver.PostAsJsonAsync($"/api/v1/trips/{tripId}/start", StartBody());
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var started = await startResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("InProgress", started.GetProperty("status").GetString());

        // End (admin with ScheduleTrips permission)
        var endResp = await admin.PostAsJsonAsync($"/api/v1/trips/{tripId}/end", EndBody());
        Assert.Equal(HttpStatusCode.OK, endResp.StatusCode);

        var ended = await endResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Completed", ended.GetProperty("status").GetString());

        // Bus should be Available again
        using var db = _factory.CreateDbContext();
        var bus = await db.Buses.FindAsync(_busId);
        Assert.Equal(BusStatus.Available, bus!.Status);
    }

    [Fact]
    public async Task StartTrip_WrongDriver_Returns403()
    {
        using var admin   = AdminClient();
        using var driver2 = DriverClient(_driver2UserId);

        var start = DateTime.UtcNow.Date.AddDays(2).AddHours(6);

        // Schedule the trip assigned to driver1, not driver2
        var createResp = await admin.PostAsJsonAsync("/api/v1/trips", TripBody(_driver1UserId, start));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var created = await createResp.Content.ReadFromJsonAsync<JsonElement>();
        var tripId = created.GetProperty("tripId").GetInt32();

        // Driver2 attempts to start another driver's trip
        var startResp = await driver2.PostAsJsonAsync($"/api/v1/trips/{tripId}/start", StartBody());
        Assert.Equal(HttpStatusCode.Forbidden, startResp.StatusCode);
    }

    [Fact]
    public async Task ConcurrentUpdate_SecondRequestReturns409WithFieldDetails()
    {
        using var admin = AdminClient();

        var start = DateTime.UtcNow.Date.AddDays(3).AddHours(6);

        var createResp = await admin.PostAsJsonAsync("/api/v1/trips", TripBody(_driver1UserId, start));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

        var created = await createResp.Content.ReadFromJsonAsync<JsonElement>();
        var tripId = created.GetProperty("tripId").GetInt32();
        var rowVersion = created.GetProperty("rowVersion").GetString()!;

        var updateBody = new
        {
            routeId        = _routeId,
            busId          = _busId,
            driverId       = _driver1UserId,
            tripDate       = start.AddDays(1).ToString("yyyy-MM-dd"),
            scheduledStart = start.AddDays(1).ToString("o"),
        };

        // First update succeeds
        using var req1 = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/trips/{tripId}");
        req1.Headers.TryAddWithoutValidation("If-Match", $"\"{rowVersion}\"");
        req1.Content = JsonContent.Create(updateBody);
        var resp1 = await admin.SendAsync(req1);
        Assert.Equal(HttpStatusCode.OK, resp1.StatusCode);

        // Second update with the stale rowVersion returns 409
        using var req2 = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/trips/{tripId}");
        req2.Headers.TryAddWithoutValidation("If-Match", $"\"{rowVersion}\"");
        req2.Content = JsonContent.Create(updateBody);
        var resp2 = await admin.SendAsync(req2);
        Assert.Equal(HttpStatusCode.Conflict, resp2.StatusCode);

        var body = await resp2.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.TryGetProperty("currentRowVersion", out _),
            "409 response should include currentRowVersion for client to merge.");
    }
}
