using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<User> Users => Set<User>();
    public DbSet<AdminPermission> AdminPermissions => Set<AdminPermission>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<EmployeeRoute> EmployeeRoutes => Set<EmployeeRoute>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Stop> Stops => Set<Stop>();
    public DbSet<Route> Routes => Set<Route>();
    public DbSet<RouteStop> RouteStops => Set<RouteStop>();
    public DbSet<Bus> Buses => Set<Bus>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<TripLocation> TripLocations => Set<TripLocation>();
    public DbSet<TripLocationHistory> TripLocationsHistory => Set<TripLocationHistory>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<NotificationDelivery> NotificationDeliveries => Set<NotificationDelivery>();
    public DbSet<Incident> Incidents => Set<Incident>();
    public DbSet<Request> Requests => Set<Request>();
    public DbSet<RouteChangeRequest> RouteChangeRequests => Set<RouteChangeRequest>();
    public DbSet<AbsenceRequest> AbsenceRequests => Set<AbsenceRequest>();
    public DbSet<LateArrivalRequest> LateArrivalRequests => Set<LateArrivalRequest>();
    public DbSet<StopChangeRequest> StopChangeRequests => Set<StopChangeRequest>();
    public DbSet<TripAttendance> TripAttendances => Set<TripAttendance>();
    public DbSet<TripRating> TripRatings => Set<TripRating>();
    public DbSet<SystemSettings> SystemSettings => Set<SystemSettings>();
    public DbSet<TripPunctualityView> TripPunctuality => Set<TripPunctualityView>();
    public DbSet<TripMonitoring> TripMonitorings => Set<TripMonitoring>();
    public DbSet<SegmentTravelStats> SegmentTravelStats => Set<SegmentTravelStats>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // Global soft-delete filters — use IgnoreQueryFilters() in admin/audit contexts
        modelBuilder.Entity<User>().HasQueryFilter(u => u.DeletedAt == null);
        modelBuilder.Entity<Route>().HasQueryFilter(r => r.DeletedAt == null);
        modelBuilder.Entity<Stop>().HasQueryFilter(s => s.DeletedAt == null);
        modelBuilder.Entity<Bus>().HasQueryFilter(b => b.DeletedAt == null);

        base.OnModelCreating(modelBuilder);
    }
}
