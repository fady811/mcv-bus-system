using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using McvBus.Application.DTOs.Auth;
using McvBus.Application.Services;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace McvBus.Tests.Integration;

[Trait("Category", "Integration")]
public class UsersIntegrationTests : IClassFixture<McvBusTestFactory>, IAsyncLifetime
{
    private readonly McvBusTestFactory _factory;

    private const string AdminEmployeeNumber = "INT-ADMIN-001";
    private const string EmployeeNumber = "INT-EMP-001";
    private const string TestPassword = "TestPass123!";

    private int _adminUserId;
    private int _employeeUserId;

    public UsersIntegrationTests(McvBusTestFactory factory) => _factory = factory;

    public async Task InitializeAsync()
    {
        using var db = _factory.CreateDbContext();
        await db.Database.MigrateAsync();

        var hasher = new PasswordHasher();

        // Admin user (role=2)
        var existingAdmin = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmployeeNumber == AdminEmployeeNumber);
        if (existingAdmin is not null) { db.Users.Remove(existingAdmin); await db.SaveChangesAsync(); }

        var admin = new User
        {
            EmployeeNumber = AdminEmployeeNumber,
            FullName = "Integration Admin",
            PasswordHash = hasher.Hash(TestPassword),
            RoleId = 2, // Admin
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
        };
        db.Users.Add(admin);
        await db.SaveChangesAsync();
        _adminUserId = admin.UserId;

        // Regular employee user (role=4)
        var existingEmp = await db.Users.IgnoreQueryFilters()
            .FirstOrDefaultAsync(u => u.EmployeeNumber == EmployeeNumber);
        if (existingEmp is not null) { db.Users.Remove(existingEmp); await db.SaveChangesAsync(); }

        var emp = new User
        {
            EmployeeNumber = EmployeeNumber,
            FullName = "Integration Employee",
            PasswordHash = hasher.Hash(TestPassword),
            RoleId = 4, // Employee
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
        };
        db.Users.Add(emp);
        await db.SaveChangesAsync();
        _employeeUserId = emp.UserId;
    }

    public async Task DisposeAsync()
    {
        using var db = _factory.CreateDbContext();
        foreach (var num in new[] { AdminEmployeeNumber, EmployeeNumber })
        {
            var u = await db.Users.IgnoreQueryFilters()
                .FirstOrDefaultAsync(x => x.EmployeeNumber == num);
            if (u is not null)
            {
                var tokens = await db.RefreshTokens.Where(t => t.UserId == u.UserId).ToListAsync();
                db.RefreshTokens.RemoveRange(tokens);
                var perms = await db.AdminPermissions.Where(p => p.UserId == u.UserId).ToListAsync();
                db.AdminPermissions.RemoveRange(perms);
                db.Users.Remove(u);
            }
        }
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task NonSuperAdmin_CannotModifyPermissions_Returns403()
    {
        // Build a token for a regular Admin (not SuperAdmin) — this bypasses the rate-limit
        var adminToken = BuildToken(_adminUserId, RoleName.Admin);
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", adminToken);

        var resp = await client.PutAsJsonAsync(
            $"/api/v1/users/{_employeeUserId}/permissions",
            new { permissionKeys = Array.Empty<string>() });

        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    [Fact]
    public async Task SoftDeletedUser_CannotLogin_Returns403()
    {
        // Soft-delete the employee
        using (var db = _factory.CreateDbContext())
        {
            var u = await db.Users.FindAsync(_employeeUserId);
            u!.DeletedAt = DateTime.UtcNow;
            u.DeletedBy = _adminUserId;
            u.IsActive = false;
            await db.SaveChangesAsync();
        }

        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login",
            new { employeeNumber = EmployeeNumber, password = TestPassword });

        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    private static string BuildToken(int userId, string role, params string[] perms)
    {
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(McvBusTestFactory.TestJwtSecret));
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
}
