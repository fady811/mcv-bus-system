using McvBus.Application.Common;
using McvBus.Application.DTOs.Reports;
using McvBus.Application.Interfaces;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class ReportService : IReportService
{
    private readonly AppDbContext _db;

    public ReportService(AppDbContext db) => _db = db;

    // ── Punctuality ───────────────────────────────────────────────────────────

    public async Task<PunctualityReportDto> GetPunctualityAsync(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var q = _db.TripPunctuality.AsQueryable();
        if (from.HasValue) q = q.Where(t => t.TripDate >= from.Value);
        if (to.HasValue)   q = q.Where(t => t.TripDate <= to.Value);
        var rows = await q.ToListAsync(ct);

        if (rows.Count == 0)
            return new PunctualityReportDto(0, 0, 0, 0, []);

        int onTime = rows.Count(r => r.IsOnTime);
        double onTimeRate = (double)onTime / rows.Count;
        double avgDelay = rows.Where(r => r.StartDelayMinutes.HasValue)
                              .Average(r => (double)r.StartDelayMinutes!.Value);

        var byRoute = rows
            .GroupBy(r => new { r.RouteId, r.RouteName })
            .Select(g => new RouteOnTimeDto(
                g.Key.RouteId,
                g.Key.RouteName,
                (double)g.Count(r => r.IsOnTime) / g.Count(),
                g.Where(r => r.StartDelayMinutes.HasValue)
                 .DefaultIfEmpty()
                 .Average(r => r?.StartDelayMinutes ?? 0)
            ))
            .ToList();

        return new PunctualityReportDto(rows.Count, onTime, onTimeRate, avgDelay, byRoute);
    }

    // ── Driver report ─────────────────────────────────────────────────────────

    public async Task<DriverReportDto> GetDriverReportAsync(int driverId, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var driver = await _db.Users.FindAsync([driverId], ct)
            ?? throw new NotFoundException("User", driverId);

        var tripsQuery = _db.TripPunctuality.Where(t => t.DriverId == driverId);
        if (from.HasValue) tripsQuery = tripsQuery.Where(t => t.TripDate >= from.Value);
        if (to.HasValue)   tripsQuery = tripsQuery.Where(t => t.TripDate <= to.Value);
        var trips = await tripsQuery.ToListAsync(ct);

        var incidentsQuery = _db.Incidents.Where(i => i.DriverId == driverId);
        if (from.HasValue) incidentsQuery = incidentsQuery.Where(i => i.ReportedAt >= from.Value.ToDateTime(TimeOnly.MinValue));
        if (to.HasValue)   incidentsQuery = incidentsQuery.Where(i => i.ReportedAt < to.Value.AddDays(1).ToDateTime(TimeOnly.MinValue));
        int incidentCount = await incidentsQuery.CountAsync(ct);

        var ratingsQuery = _db.TripRatings.Where(r => r.Trip.DriverId == driverId);
        if (from.HasValue) ratingsQuery = ratingsQuery.Where(r => r.Trip.TripDate >= from.Value);
        if (to.HasValue)   ratingsQuery = ratingsQuery.Where(r => r.Trip.TripDate <= to.Value);
        double avgRating = await ratingsQuery
            .Select(r => (double)r.DriverRatingValue)
            .DefaultIfEmpty(0)
            .AverageAsync(ct);

        int onTime = trips.Count(t => t.IsOnTime);
        double onTimeRate = trips.Count > 0 ? (double)onTime / trips.Count : 0;
        double avgDelay = trips.Count > 0
            ? trips.Where(t => t.StartDelayMinutes.HasValue)
                   .DefaultIfEmpty()
                   .Average(t => t?.StartDelayMinutes ?? 0)
            : 0;

        return new DriverReportDto(
            driverId, driver.FullName, trips.Count,
            onTimeRate, avgDelay, incidentCount, avgRating);
    }

    // ── Route report ──────────────────────────────────────────────────────────

    public async Task<RouteReportDto> GetRouteReportAsync(int routeId, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var route = await _db.Routes.FindAsync([routeId], ct)
            ?? throw new NotFoundException("Route", routeId);

        var tripsQuery = _db.TripPunctuality.Where(t => t.RouteId == routeId);
        if (from.HasValue) tripsQuery = tripsQuery.Where(t => t.TripDate >= from.Value);
        if (to.HasValue)   tripsQuery = tripsQuery.Where(t => t.TripDate <= to.Value);
        var trips = await tripsQuery.ToListAsync(ct);

        int onTime = trips.Count(t => t.IsOnTime);
        double onTimeRate = trips.Count > 0 ? (double)onTime / trips.Count : 0;

        // Per-stop delay requires TripStopArrivals (Phase 7) — stubbed until then.
        var byStop = new List<StopDelayDto>();

        return new RouteReportDto(routeId, route.RouteName, trips.Count, onTimeRate, byStop);
    }

    // ── Attendance ────────────────────────────────────────────────────────────

    public async Task<AttendanceReportDto> GetAttendanceReportAsync(
        AttendanceReportQuery query, CancellationToken ct)
    {
        var q = _db.TripAttendances.Include(a => a.Trip).AsQueryable();
        if (query.RouteId.HasValue)
            q = q.Where(a => a.Trip.RouteId == query.RouteId.Value);
        if (query.From.HasValue)
            q = q.Where(a => a.Trip.TripDate >= query.From.Value);
        if (query.To.HasValue)
            q = q.Where(a => a.Trip.TripDate <= query.To.Value);

        var records = await q.ToListAsync(ct);

        int present  = records.Count(r => r.Status == AttendanceStatus.Present);
        int absent   = records.Count(r => r.Status == AttendanceStatus.Absent);
        int notified = records.Count(r => r.Status == AttendanceStatus.NotifiedAbsence);
        double rate  = records.Count > 0 ? (double)present / records.Count : 0;

        List<AttendanceGroupDto> groups = query.GroupBy switch
        {
            "week" => records
                .GroupBy(r => $"{System.Globalization.ISOWeek.GetYear(r.Trip.TripDate.ToDateTime(TimeOnly.MinValue))}-W{System.Globalization.ISOWeek.GetWeekOfYear(r.Trip.TripDate.ToDateTime(TimeOnly.MinValue)):D2}")
                .Select(g => new AttendanceGroupDto(
                    g.Key,
                    g.Count(r => r.Status == AttendanceStatus.Present),
                    g.Count(r => r.Status == AttendanceStatus.Absent),
                    g.Count(r => r.Status == AttendanceStatus.NotifiedAbsence)))
                .ToList(),
            "route" => records
                .GroupBy(r => r.Trip.RouteId.ToString())
                .Select(g => new AttendanceGroupDto(
                    g.Key,
                    g.Count(r => r.Status == AttendanceStatus.Present),
                    g.Count(r => r.Status == AttendanceStatus.Absent),
                    g.Count(r => r.Status == AttendanceStatus.NotifiedAbsence)))
                .ToList(),
            _ => records  // default: day
                .GroupBy(r => r.Trip.TripDate.ToString("yyyy-MM-dd"))
                .Select(g => new AttendanceGroupDto(
                    g.Key,
                    g.Count(r => r.Status == AttendanceStatus.Present),
                    g.Count(r => r.Status == AttendanceStatus.Absent),
                    g.Count(r => r.Status == AttendanceStatus.NotifiedAbsence)))
                .ToList(),
        };

        return new AttendanceReportDto(records.Count, present, absent, notified, rate, groups);
    }

    // ── Incidents ─────────────────────────────────────────────────────────────

    public async Task<IncidentsReportDto> GetIncidentsReportAsync(DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var q = _db.Incidents.AsQueryable();
        if (from.HasValue) q = q.Where(i => i.ReportedAt >= from.Value.ToDateTime(TimeOnly.MinValue));
        if (to.HasValue)   q = q.Where(i => i.ReportedAt < to.Value.AddDays(1).ToDateTime(TimeOnly.MinValue));
        var incidents = await q.ToListAsync(ct);

        int open = incidents.Count(i => !i.IsResolved);

        double mtr = incidents
            .Where(i => i.IsResolved && i.ResolvedAt.HasValue)
            .Select(i => (i.ResolvedAt!.Value - i.ReportedAt).TotalMinutes)
            .DefaultIfEmpty(0)
            .Average();

        var byType = incidents
            .GroupBy(i => i.IncidentType.ToString())
            .Select(g => new IncidentTypeCountDto(g.Key, g.Count()))
            .ToList();

        var bySeverity = incidents
            .GroupBy(i => (int)i.Severity)
            .Select(g => new IncidentSeverityCountDto(g.Key, g.Count()))
            .ToList();

        return new IncidentsReportDto(incidents.Count, open, mtr, byType, bySeverity);
    }

    // ── Dashboard ─────────────────────────────────────────────────────────────

    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync(CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var sevenDaysAgo = DateTime.UtcNow.AddDays(-7);

        var (activeTrips, delayedTrips, openIncidents, pendingRequests,
             busesAvailable, busesOnTrip, busesMaintenance) =
        (
            await _db.Trips.CountAsync(t => t.Status == TripStatus.InProgress, ct),
            await _db.Trips.CountAsync(
                t => t.Status == TripStatus.InProgress && t.ActualStart != null
                  && t.ScheduledStart < t.ActualStart, ct),
            await _db.Incidents.CountAsync(i => !i.IsResolved, ct),
            await _db.Requests.CountAsync(r => r.Status == RequestStatus.Pending, ct),
            await _db.Buses.CountAsync(b => b.Status == BusStatus.Available, ct),
            await _db.Buses.CountAsync(b => b.Status == BusStatus.OnTrip, ct),
            await _db.Buses.CountAsync(b => b.Status == BusStatus.Maintenance, ct)
        );

        var todayTrips = await _db.TripPunctuality
            .Where(t => t.TripDate == today)
            .ToListAsync(ct);

        double todayOnTimeRate = todayTrips.Count > 0
            ? (double)todayTrips.Count(t => t.IsOnTime) / todayTrips.Count
            : 0;

        double avgRating = await _db.TripRatings
            .Where(r => r.CreatedAt >= sevenDaysAgo)
            .AverageAsync(r => (double?)r.TripRatingValue, ct) ?? 0;

        return new DashboardSummaryDto(
            activeTrips, delayedTrips, openIncidents, pendingRequests,
            busesAvailable, busesOnTrip, busesMaintenance,
            todayOnTimeRate, avgRating);
    }

    public async Task<IReadOnlyList<DashboardAlertDto>> GetDashboardAlertsAsync(CancellationToken ct)
    {
        var openIncidents = await _db.Incidents
            .Where(i => !i.IsResolved)
            .Select(i => new DashboardAlertDto(
                "Incident",
                i.TripId,
                i.IncidentId,
                $"Severity {i.Severity} {i.IncidentType} reported",
                i.ReportedAt))
            .ToListAsync(ct);

        return openIncidents;
    }

    // ── Audit logs ────────────────────────────────────────────────────────────

    public async Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogQuery query, CancellationToken ct)
    {
        var q = _db.AuditLogs.Include(a => a.Actor).AsQueryable();

        if (query.UserId.HasValue)   q = q.Where(a => a.UserId == query.UserId);
        if (query.Entity != null)    q = q.Where(a => a.Entity == query.Entity);
        if (query.EntityId != null)  q = q.Where(a => a.EntityId == query.EntityId);
        if (query.Action != null)    q = q.Where(a => a.Action == query.Action);
        if (query.From.HasValue)     q = q.Where(a => a.CreatedAt >= query.From.Value);
        if (query.To.HasValue)       q = q.Where(a => a.CreatedAt <= query.To.Value);

        int pageSize = Math.Clamp(query.PageSize, 1, 200);
        int page = Math.Max(query.Page, 1);
        int skip = (page - 1) * pageSize;

        int totalCount = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(a => a.CreatedAt)
            .Skip(skip)
            .Take(pageSize)
            .Select(a => new AuditLogDto(
                a.AuditLogId,
                a.UserId,
                a.Actor != null ? a.Actor.FullName : null,
                a.Action,
                a.Entity,
                a.EntityId,
                a.OldValues,
                a.NewValues,
                a.IpAddress,
                a.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<AuditLogDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = pageSize,
        };
    }

    // ── Settings ──────────────────────────────────────────────────────────────

    public async Task<SettingsDto> GetSettingsAsync(CancellationToken ct)
    {
        var all = await _db.SystemSettings.ToDictionaryAsync(s => s.SettingKey, s => s.SettingValue, ct);

        return new SettingsDto(
            int.Parse(all.GetValueOrDefault("DelayAlertThresholdMinutes", "10")),
            int.Parse(all.GetValueOrDefault("DefaultGeofenceRadius", "500")),
            int.Parse(all.GetValueOrDefault("LocationIntervalSeconds", "12")),
            int.Parse(all.GetValueOrDefault("RatingWindowHours", "48")),
            int.Parse(all.GetValueOrDefault("EtaCacheSeconds", "30"))
        );
    }

    public async Task UpdateSettingsAsync(UpdateSettingsRequest request, int actingUserId, CancellationToken ct)
    {
        var updates = new Dictionary<string, string?>();
        if (request.DelayAlertThresholdMinutes.HasValue)
            updates["DelayAlertThresholdMinutes"] = request.DelayAlertThresholdMinutes.Value.ToString();
        if (request.DefaultGeofenceRadius.HasValue)
            updates["DefaultGeofenceRadius"] = request.DefaultGeofenceRadius.Value.ToString();
        if (request.LocationIntervalSeconds.HasValue)
            updates["LocationIntervalSeconds"] = request.LocationIntervalSeconds.Value.ToString();
        if (request.RatingWindowHours.HasValue)
            updates["RatingWindowHours"] = request.RatingWindowHours.Value.ToString();
        if (request.EtaCacheSeconds.HasValue)
            updates["EtaCacheSeconds"] = request.EtaCacheSeconds.Value.ToString();

        foreach (var kv in updates)
        {
            var setting = await _db.SystemSettings.FindAsync([kv.Key], ct);
            if (setting != null)
            {
                setting.SettingValue = kv.Value!;
                setting.UpdatedBy = actingUserId;
                setting.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _db.SaveChangesAsync(ct);
    }
}
