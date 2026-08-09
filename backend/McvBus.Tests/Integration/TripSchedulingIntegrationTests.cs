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
/// Happy-path and 409 conflict tests for trip scheduling.
/// Requires a local SQL Server at "Server=localhost;Database=McvBusIntegrationTests;...".
/// </summary>
[Trait("Category", "Integration")]
public class TripSchedulingIntegrationTests : IClassFixture<McvBusTestFactory>, IAsyncLifetime
{
    private readonly McvBusTestFactory _factory;

    private const string AdminEmpNumber   = "SCHED-ADMIN-001";
    private const string DriverEmpNumber  = "SCHED-DRV-001";
    private const string Driver2EmpNumber = "SCHED-DRV-002";
    private const string TestPassword     = "TestPass123!";

    private int _adminUserId;
    private int _driverUserId;
    private int _driver2UserId;
    private int _routeId;
    private int _busId;
    private int _bus2Id;

    public TripSchedulingIntegrationTests(McvBusTestFactory factory) => _factory = factory;

    public async Task InitializeAsync()
    {
        using var db = _factory.CreateDbContext();
        await db.Database.MigrateAsync();

        var hasher = new PasswordHasher();

        foreach (var empNo in new[] { AdminEmpNumber, DriverEmpNumber, Driver2EmpNumber })
        {
            var u = await db.Users.IgnoreQueryFilters()
                .FirstOrDefaultAsync(x => x.EmployeeNumber == empNo);
            if (u is not null) { db.Users.Remove(u); await db.SaveChangesAsync(); }
        }

        var admin = new User
        {
            EmployeeNumber = AdminEmpNumber,
            FullName       = "Sched Admin",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 2,
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(admin);
        await db.SaveChangesAsync();
        _adminUserId = admin.UserId;

        var driver = new User
        {
            EmployeeNumber = DriverEmpNumber,
            FullName       = "Sched Driver",
            PasswordHash   = hasher.Hash(TestPassword),
            RoleId         = 3,
            IsActive       = true,
            CreatedAt      = DateTime.UtcNow,
        };
        db.Users.Add(driver);
        await db.SaveChangesAsync();
        _driverUserId = driver.UserId;

        var driver2 = new User
        {
            EmployeeNumber = Driver2EmpNumber,
            FullName       = "Sched Driver 2",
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
            RouteName = "Integration Test Route (Sched)",
            Direction = 0,
            IsActive  = true,
            CreatedAt = DateTime.UtcNow,
        };
        db.Routes.Add(route);
        await db.SaveChangesAsync();
        _routeId = route.RouteId;

        var bus = new Bus
        {
            PlateNumber = "INT-SCHED-1",
            Capacity    = 30,
            Status      = BusStatus.Available,
            CreatedAt   = DateTime.UtcNow,
        };
        db.Buses.Add(bus);
        await db.SaveChangesAsync();
        _busId = bus.BusId;

        var bus2 = new Bus
        {
            PlateNumber = "INT-SCHED-2",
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

        if (_bus2Id > 0) await db.Buses.IgnoreQueryFilters().Where(b => b.BusId == _bus2Id).ExecuteDeleteAsync();
        if (_busId  > 0) await db.Buses.IgnoreQueryFilters().Where(b => b.BusId == _busId).ExecuteDeleteAsync();
        if (_routeId > 0) await db.Routes.IgnoreQueryFilters().Where(r => r.RouteId == _routeId).ExecuteDeleteAsync();

        foreach (var id in new[] { _driver2UserId, _driverUserId, _adminUserId })
        {
            if (id == 0) continue;
            await db.RefreshTokens.Where(t => t.UserId == id).ExecuteDeleteAsync();
            await db.AdminPermissions.Where(p => p.UserId == id).ExecuteDeleteAsync();
            await db.Users.IgnoreQueryFilters().Where(u => u.UserId == id).ExecuteDeleteAsync();
        }
    }

    private HttpClient AdminClient() =>
        ClientWith(_adminUserId, RoleName.Admin, PermissionKeys.ScheduleTrips);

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

    private object TripBody(int busId, int driverId, DateTime start) => new
    {
        routeId        = _routeId,
        busId,
        driverId,
        tripDate       = DateOnly.FromDateTime(start).ToString("yyyy-MM-dd"),
        scheduledStart = start.ToString("o"),
    };

    [Fact]
    public async Task ScheduleTrip_HappyPath_Returns201()
    {
        using var c = AdminClient();
        var start = DateTime.UtcNow.Date.AddDays(10).AddHours(7);
        var resp  = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_busId, _driverUserId, start));
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
    }

    [Fact]
    public async Task ScheduleTrip_MissingPermission_Returns403()
    {
        // Admin role but WITHOUT the ScheduleTrips permission claim
        using var c = ClientWith(_adminUserId, RoleName.Admin);
        var start = DateTime.UtcNow.Date.AddDays(11).AddHours(7);
        var resp  = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_busId, _driverUserId, start));
        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    [Fact]
    public async Task BusAlreadyBooked_Returns409()
    {
        using var c = AdminClient();
        var start = DateTime.UtcNow.Date.AddDays(12).AddHours(7);

        var first = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_busId, _driverUserId, start));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        // Same bus, same time window → bus conflict
        var second = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_busId, _driver2UserId, start));
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task DriverAlreadyBooked_Returns409()
    {
        using var c = AdminClient();
        var start = DateTime.UtcNow.Date.AddDays(13).AddHours(7);

        var first = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_busId, _driverUserId, start));
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        // Same driver, different bus → driver conflict
        var second = await c.PostAsJsonAsync("/api/v1/trips", TripBody(_bus2Id, _driverUserId, start));
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }
}
