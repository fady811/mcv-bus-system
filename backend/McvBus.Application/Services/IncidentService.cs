using McvBus.Application.Common;
using McvBus.Application.DTOs.Incidents;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class IncidentService : IIncidentService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly ITrackingHubContext _hub;

    public IncidentService(AppDbContext db, INotificationService notifications, ITrackingHubContext hub)
    {
        _db = db;
        _notifications = notifications;
        _hub = hub;
    }

    public async Task<IncidentSummaryDto> ReportIncidentAsync(
        int tripId, ReportIncidentRequest request, int driverUserId, CancellationToken ct)
    {
        var trip = await _db.Trips
            .Include(t => t.Bus)
            .FirstOrDefaultAsync(t => t.TripId == tripId, ct)
            ?? throw new NotFoundException("Trip", tripId);

        // Hard Rule 5: driver may only report on their own trip.
        if (trip.DriverId != driverUserId)
            throw new ForbiddenException("You can only report incidents for your own trip.");

        if (trip.Status != TripStatus.InProgress && trip.Status != TripStatus.Stale)
            throw new ConflictException("Incidents can only be reported for in-progress trips.", ErrorCodes.TripNotInProgress);

        // Attach latest known location if the client omitted coordinates.
        var lat = request.Latitude;
        var lon = request.Longitude;
        if (lat is null || lon is null)
        {
            var latest = await _db.TripLocations
                .Where(l => l.TripId == tripId)
                .OrderByDescending(l => l.RecordedAt)
                .Select(l => new { l.Latitude, l.Longitude })
                .FirstOrDefaultAsync(ct);

            lat ??= latest?.Latitude;
            lon ??= latest?.Longitude;
        }

        var incident = new Incident
        {
            TripId = tripId,
            DriverId = driverUserId,
            IncidentType = request.IncidentType,
            Severity = request.Severity,
            Description = request.Description,
            Latitude = lat,
            Longitude = lon,
            ReportedAt = DateTime.UtcNow,
            IsResolved = false,
        };
        _db.Incidents.Add(incident);
        await _db.SaveChangesAsync(ct);

        // Push notification to every admin holding HandleIncidents when severity ≥ 3.
        if (request.Severity >= 3)
        {
            var adminIds = await GetHandleIncidentsAdminIdsAsync(ct);
            if (adminIds.Count > 0)
                await _notifications.NotifyUsersAsync(
                    adminIds,
                    NotificationType.Incident,
                    $"Severity {request.Severity} incident reported",
                    $"{request.IncidentType} on trip {tripId}: {request.Description ?? "No description."}",
                    "Incident", incident.IncidentId, ct);
        }

        _ = _hub.SendIncidentReportedAsync(new IncidentReportedPayload(
            incident.IncidentId, incident.TripId, incident.IncidentType.ToString(),
            incident.Severity,
            incident.Latitude.HasValue ? (double)incident.Latitude.Value : null,
            incident.Longitude.HasValue ? (double)incident.Longitude.Value : null), ct);

        return await LoadSummaryAsync(incident.IncidentId, ct)
            ?? throw new NotFoundException("Incident", incident.IncidentId);
    }

    public async Task<PagedResult<IncidentSummaryDto>> GetIncidentsAsync(IncidentListQuery query, CancellationToken ct)
    {
        var q = _db.Incidents
            .Include(i => i.Trip)
                .ThenInclude(t => t.Route)
            .Include(i => i.Driver)
            .Include(i => i.Resolver)
            .AsQueryable();

        if (query.IsResolved.HasValue) q = q.Where(i => i.IsResolved == query.IsResolved.Value);
        if (query.Severity.HasValue)   q = q.Where(i => i.Severity == query.Severity.Value);
        if (query.RouteId.HasValue)    q = q.Where(i => i.Trip.RouteId == query.RouteId.Value);
        if (query.From.HasValue)       q = q.Where(i => DateOnly.FromDateTime(i.ReportedAt) >= query.From.Value);
        if (query.To.HasValue)         q = q.Where(i => DateOnly.FromDateTime(i.ReportedAt) <= query.To.Value);

        var totalCount = await q.CountAsync(ct);
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var incidents = await q
            .OrderByDescending(i => i.ReportedAt)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync(ct);

        return new PagedResult<IncidentSummaryDto>
        {
            Items = incidents.Select(MapSummary).ToList(),
            TotalCount = totalCount,
            Page = page,
            PageSize = size,
        };
    }

    public async Task<IncidentDetailDto> GetIncidentAsync(int incidentId, CancellationToken ct)
    {
        var incident = await _db.Incidents
            .Include(i => i.Trip)
                .ThenInclude(t => t.Bus)
            .Include(i => i.Trip)
                .ThenInclude(t => t.Route)
            .Include(i => i.Driver)
            .Include(i => i.Resolver)
            .FirstOrDefaultAsync(i => i.IncidentId == incidentId, ct)
            ?? throw new NotFoundException("Incident", incidentId);

        return MapDetail(incident);
    }

    public async Task<IncidentSummaryDto> ResolveIncidentAsync(
        int incidentId, ResolveIncidentRequest request, int resolvedByUserId, CancellationToken ct)
    {
        var incident = await _db.Incidents
            .Include(i => i.Trip)
                .ThenInclude(t => t.Route)
            .Include(i => i.Driver)
            .Include(i => i.Resolver)
            .FirstOrDefaultAsync(i => i.IncidentId == incidentId, ct)
            ?? throw new NotFoundException("Incident", incidentId);

        if (incident.IsResolved)
            throw new ConflictException("This incident has already been resolved.", ErrorCodes.AlreadyResolved);

        incident.IsResolved = true;
        incident.ResolvedBy = resolvedByUserId;
        incident.ResolvedAt = DateTime.UtcNow;
        incident.ResolutionNotes = request.ResolutionNotes;

        await _db.SaveChangesAsync(ct);

        // Re-load Resolver nav after setting.
        incident.Resolver = await _db.Users.FindAsync([resolvedByUserId], ct);

        return MapSummary(incident);
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private async Task<List<int>> GetHandleIncidentsAdminIdsAsync(CancellationToken ct) =>
        await _db.AdminPermissions
            .Where(ap => ap.Permission.PermissionKey == PermissionKeys.HandleIncidents)
            .Select(ap => ap.UserId)
            .Distinct()
            .ToListAsync(ct);

    private async Task<IncidentSummaryDto?> LoadSummaryAsync(int incidentId, CancellationToken ct)
    {
        var incident = await _db.Incidents
            .Include(i => i.Trip)
                .ThenInclude(t => t.Route)
            .Include(i => i.Driver)
            .Include(i => i.Resolver)
            .FirstOrDefaultAsync(i => i.IncidentId == incidentId, ct);
        return incident is null ? null : MapSummary(incident);
    }

    private static IncidentSummaryDto MapSummary(Incident i) => new(
        i.IncidentId, i.TripId, i.Trip.RouteId, i.Trip.Route.RouteName, i.DriverId, i.Driver.FullName,
        i.IncidentType, i.Severity, i.Description, i.Latitude, i.Longitude,
        i.ReportedAt, i.IsResolved, i.ResolvedBy, i.Resolver?.FullName,
        i.ResolvedAt, i.ResolutionNotes
    );

    private static IncidentDetailDto MapDetail(Incident i) => new(
        i.IncidentId, i.TripId, i.Trip.Bus.PlateNumber, i.Trip.RouteId, i.Trip.Route.RouteName,
        i.DriverId, i.Driver.FullName, i.IncidentType, i.Severity, i.Description,
        i.Latitude, i.Longitude, i.ReportedAt, i.IsResolved,
        i.ResolvedBy, i.Resolver?.FullName, i.ResolvedAt, i.ResolutionNotes
    );
}
