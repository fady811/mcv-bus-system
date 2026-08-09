using System.Security.Claims;
using McvBus.Domain.Constants;
using McvBus.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Api.Hubs;

[Authorize]
public class TrackingHub : Hub
{
    private readonly AppDbContext _db;

    public TrackingHub(AppDbContext db) => _db = db;

    private int CallerId =>
        int.TryParse(Context.User?.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? Context.User?.FindFirstValue("sub"), out var id) ? id : 0;

    private bool HasPermission(string key) =>
        Context.User?.FindAll("perm").Any(c => c.Value == key) == true ||
        Context.User?.FindFirstValue(ClaimTypes.Role) is "SuperAdmin";

    public async Task SubscribeToAdminFeed()
    {
        if (!HasPermission(PermissionKeys.ViewLiveMap))
            throw new HubException("You do not have permission to subscribe to the admin feed.");

        await Groups.AddToGroupAsync(Context.ConnectionId, "admin-feed");
    }

    public async Task SubscribeToTrip(int tripId)
    {
        if (HasPermission(PermissionKeys.ViewLiveMap))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"trip-{tripId}");
            await SendLatestLocationAsync(tripId);
            return;
        }

        var callerId = CallerId;
        var trip = await _db.Trips
            .AsNoTracking()
            .Select(t => new { t.TripId, t.DriverId, t.RouteId })
            .FirstOrDefaultAsync(t => t.TripId == tripId);

        if (trip is null)
            throw new HubException($"Trip {tripId} not found.");

        if (trip.DriverId == callerId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"trip-{tripId}");
            await SendLatestLocationAsync(tripId);
            return;
        }

        var isOnRoute = await _db.EmployeeRoutes
            .AnyAsync(er => er.RouteId == trip.RouteId && er.UserId == callerId);

        if (!isOnRoute)
            throw new HubException("You are not authorised to subscribe to this trip.");

        await Groups.AddToGroupAsync(Context.ConnectionId, $"trip-{tripId}");
        await SendLatestLocationAsync(tripId);
    }

    private async Task SendLatestLocationAsync(int tripId)
    {
        var latest = await _db.TripLocations
            .Where(l => l.TripId == tripId && (l.AccuracyMeters == null || l.AccuracyMeters <= 100))
            .OrderByDescending(l => l.RecordedAt)
            .Select(l => new
            {
                l.Latitude, l.Longitude, l.Speed, l.Heading, l.RecordedAt
            })
            .FirstOrDefaultAsync();

        if (latest is null) return;

        await Clients.Caller.SendAsync("LocationUpdated", new
        {
            tripId,
            latitude   = (double)latest.Latitude,
            longitude  = (double)latest.Longitude,
            speed      = latest.Speed.HasValue ? (double?)latest.Speed.Value : null,
            heading    = latest.Heading.HasValue ? (double?)latest.Heading.Value : null,
            recordedAt = latest.RecordedAt,
        });
    }

    public async Task UnsubscribeFromTrip(int tripId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"trip-{tripId}");
    }

    public override Task OnConnectedAsync() => base.OnConnectedAsync();

    public override Task OnDisconnectedAsync(Exception? exception) =>
        base.OnDisconnectedAsync(exception);
}
