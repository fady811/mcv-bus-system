using McvBus.Application.Interfaces;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace McvBus.Application.Jobs;

public class DelayAlertJob
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notify;
    private readonly ITrackingHubContext _hub;
    private readonly IJobExecutionLog _log;
    private readonly ILogger<DelayAlertJob> _logger;

    // In-memory dedup: (TripId, StopId) pairs already alerted this trip.
    // In production this would be persisted; for now a singleton-scoped set suffices.
    private static readonly HashSet<(int TripId, int StopId)> _alerted = new();

    public DelayAlertJob(
        AppDbContext db,
        INotificationService notify,
        ITrackingHubContext hub,
        IJobExecutionLog log,
        ILogger<DelayAlertJob> logger)
    {
        _db     = db;
        _notify = notify;
        _hub    = hub;
        _log    = log;
        _logger = logger;
    }

    public async Task ExecuteAsync()
    {
        try
        {
            var thresholdSetting = await _db.SystemSettings
                .Where(s => s.SettingKey == "DelayAlertThresholdMinutes")
                .Select(s => s.SettingValue)
                .FirstOrDefaultAsync();
            int threshold = int.TryParse(thresholdSetting, out var t) ? t : 10;

            var now = DateTime.UtcNow;

            // Find in-progress trips whose scheduled start has passed the threshold
            var delayedTrips = await _db.Trips
                .Include(t => t.Route)
                .Where(t => t.Status == TripStatus.InProgress && t.ActualStart != null)
                .Select(t => new
                {
                    t.TripId,
                    t.RouteId,
                    RouteName = t.Route.RouteName,
                    DelayMinutes = EF.Functions.DateDiffMinute(t.ScheduledStart, now)
                })
                .Where(t => t.DelayMinutes >= threshold)
                .ToListAsync();

            foreach (var trip in delayedTrips)
            {
                // Use RouteId as a proxy stop key to avoid repeat alerts per trip
                var key = (trip.TripId, trip.RouteId);
                if (_alerted.Contains(key)) continue;

                _alerted.Add(key);

                // Broadcast to admin dashboard over SignalR
                _ = _hub.SendDelayAlertAsync(new DelayAlertPayload(
                    trip.TripId, trip.RouteName, trip.DelayMinutes, null));

                // Notify employees on this route via FCM
                var userIds = await _db.EmployeeRoutes
                    .Where(er => er.RouteId == trip.RouteId)
                    .Select(er => er.UserId)
                    .ToListAsync();

                if (userIds.Count > 0)
                    await _notify.NotifyUsersAsync(
                        userIds,
                        NotificationType.Delay,
                        "Trip Delayed",
                        $"Your trip is delayed by approximately {trip.DelayMinutes} minutes.",
                        relatedEntityType: "Trip",
                        relatedEntityId: trip.TripId);
            }

            // Clear alerts for trips that are no longer in progress
            var activeTrips = await _db.Trips
                .Where(t => t.Status == TripStatus.InProgress)
                .Select(t => t.TripId)
                .ToListAsync();

            _alerted.RemoveWhere(k => !activeTrips.Contains(k.TripId));

            _log.Record(nameof(DelayAlertJob), success: true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "DelayAlertJob failed");
            _log.Record(nameof(DelayAlertJob), success: false, error: ex.Message);
        }
    }
}
