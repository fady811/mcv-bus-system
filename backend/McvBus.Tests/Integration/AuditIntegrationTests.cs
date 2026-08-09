using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace McvBus.Tests.Integration;

/// <summary>
/// Verifies that the AuditSaveChangesInterceptor writes an audit entry when
/// a tracked entity is modified. Runs against the local SQL Server test DB.
/// </summary>
[Collection("Integration")]
public class AuditIntegrationTests : IClassFixture<McvBusTestFactory>
{
    private readonly McvBusTestFactory _factory;

    public AuditIntegrationTests(McvBusTestFactory factory) => _factory = factory;

    [Fact(Skip = "Requires local SQL Server — run manually")]
    public async Task UpdateRoute_WritesAuditEntry_WithOldAndNewValues()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        // Find any route to update
        var route = await db.Routes.FirstOrDefaultAsync();
        if (route is null) return; // nothing to test against

        string originalName = route.RouteName;
        string updatedName  = originalName + "_audit_test";

        route.RouteName = updatedName;
        await db.SaveChangesAsync();

        var log = await db.AuditLogs
            .Where(a => a.Entity == nameof(Route) && a.EntityId == route.RouteId.ToString()
                        && a.Action == "Update")
            .OrderByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync();

        Assert.NotNull(log);
        Assert.Contains("RouteName", log.OldValues ?? string.Empty);
        Assert.Contains(updatedName, log.NewValues ?? string.Empty);

        // Restore
        route.RouteName = originalName;
        await db.SaveChangesAsync();
    }
}
