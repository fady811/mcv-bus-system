using Dapper;
using McvBus.Application.Interfaces;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace McvBus.Application.Jobs;

public class StaleTripMonitorJob
{
    private readonly AppDbContext _db;
    private readonly IJobExecutionLog _log;
    private readonly ILogger<StaleTripMonitorJob> _logger;
    private readonly ITrackingHubContext _hub;

    public StaleTripMonitorJob(
        AppDbContext db,
        IJobExecutionLog log,
        ILogger<StaleTripMonitorJob> logger,
        ITrackingHubContext hub)
    {
        _db     = db;
        _log    = log;
        _logger = logger;
        _hub    = hub;
    }

    public async Task ExecuteAsync()
    {
        try
        {
            var settings = await _db.SystemSettings
                .Where(s => s.SettingKey == "StaleTripMinutes" || s.SettingKey == "AbandonTripMinutes")
                .ToDictionaryAsync(s => s.SettingKey, s => int.Parse(s.SettingValue));

            int staleMinutes   = settings.GetValueOrDefault("StaleTripMinutes", 10);
            int abandonMinutes = settings.GetValueOrDefault("AbandonTripMinutes", 30);

            var cs = _db.Database.GetConnectionString()!;
            using var conn = new SqlConnection(cs);
            await conn.ExecuteAsync("sp_DetectStuckTrips",
                new { StaleAfterMinutes = staleMinutes, AbandonAfterMinutes = abandonMinutes },
                commandType: System.Data.CommandType.StoredProcedure);

            // Broadcast TripStale for newly flagged trips, then stamp AdminNotifiedAt.
            var newlyStale = await _db.TripMonitorings
                .Where(m => m.HeartbeatStatus == HeartbeatStatus.Stale && m.AdminNotifiedAt == null)
                .Include(m => m.Trip).ThenInclude(t => t.Route)
                .ToListAsync();

            foreach (var m in newlyStale)
            {
                var silent = m.StaleSince.HasValue
                    ? (int)(DateTime.UtcNow - m.StaleSince.Value).TotalMinutes
                    : staleMinutes;
                _ = _hub.SendTripStaleAsync(new TripStalePayload(
                    m.TripId, m.Trip.Route.RouteName,
                    m.LastLocationAt ?? DateTime.UtcNow, silent));
            }

            if (newlyStale.Count > 0)
                await _db.TripMonitorings
                    .Where(m => m.HeartbeatStatus == HeartbeatStatus.Stale && m.AdminNotifiedAt == null)
                    .ExecuteUpdateAsync(s => s.SetProperty(m => m.AdminNotifiedAt, DateTime.UtcNow));

            // Broadcast TripAutoClosed for trips the SP just auto-closed (EndedBy = null, recent ActualEnd).
            var cutoff = DateTime.UtcNow.AddMinutes(-2);
            var autoClosed = await _db.Trips
                .Where(t => t.Status == TripStatus.Completed
                         && t.EndedBy == null
                         && t.ActualEnd >= cutoff)
                .ToListAsync();

            foreach (var t in autoClosed)
                _ = _hub.SendTripAutoClosedAsync(t.TripId,
                    new TripAutoClosedPayload(t.TripId, t.ActualEnd!.Value,
                        "Auto-closed after extended silence"));

            _log.Record(nameof(StaleTripMonitorJob), success: true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "StaleTripMonitorJob failed");
            _log.Record(nameof(StaleTripMonitorJob), success: false, error: ex.Message);
        }
    }
}
