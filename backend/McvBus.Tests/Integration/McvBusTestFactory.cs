using McvBus.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace McvBus.Tests.Integration;

public class McvBusTestFactory : WebApplicationFactory<Program>
{
    private const string TestDb = "McvBusIntegrationTests";
    private const string TestConnectionString =
        "Server=localhost;Database=McvBusIntegrationTests;Trusted_Connection=True;TrustServerCertificate=True";

    // Use a known secret so tests can craft tokens when needed
    public const string TestJwtSecret = "integration-test-secret-key-that-is-32-chars+";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, cfg) =>
        {
            cfg.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = TestConnectionString,
                ["Jwt:SecretKey"]             = TestJwtSecret,
                ["Jwt:AccessTokenMinutes"]    = "5",
                ["Hangfire:UseDashboard"]     = "false",
            });
        });

        builder.ConfigureServices(services =>
        {
            // Replace DbContextPool with plain DbContext pointing at test DB
            var toRemove = services
                .Where(d => d.ServiceType == typeof(DbContextOptions<AppDbContext>)
                         || (d.ServiceType.IsGenericType &&
                             d.ServiceType.GetGenericTypeDefinition() == typeof(DbContextOptions<>)))
                .ToList();
            foreach (var d in toRemove)
                services.Remove(d);

            services.AddDbContext<AppDbContext>(opts =>
                opts.UseSqlServer(TestConnectionString,
                    sql => sql.EnableRetryOnFailure(3, TimeSpan.FromSeconds(5), null)));
        });
    }

    public AppDbContext CreateDbContext()
    {
        var scope = Services.CreateScope();
        return scope.ServiceProvider.GetRequiredService<AppDbContext>();
    }
}
