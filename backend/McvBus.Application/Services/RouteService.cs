using McvBus.Application.Common;
using McvBus.Application.DTOs.Routes;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class RouteService : IRouteService
{
    private readonly AppDbContext _db;
    private readonly ICacheService _cache;

    public RouteService(AppDbContext db, ICacheService cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<PagedResult<RouteSummaryDto>> GetRoutesAsync(RouteListQuery query, CancellationToken ct = default)
    {
        var q = _db.Routes.AsQueryable();

        if (query.Direction.HasValue)
            q = q.Where(r => r.Direction == query.Direction.Value);

        if (query.IsActive.HasValue)
            q = q.Where(r => r.IsActive == query.IsActive.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.ToLower();
            q = q.Where(r => r.RouteName.ToLower().Contains(s));
        }

        var totalCount = await q.CountAsync(ct);
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var items = await q
            .OrderBy(r => r.RouteName)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(r => new RouteSummaryDto(r.RouteId, r.RouteName, r.Direction, r.IsActive))
            .ToListAsync(ct);

        return new PagedResult<RouteSummaryDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = size,
        };
    }

    public async Task<RouteDetailDto> GetRouteByIdAsync(int routeId, CancellationToken ct = default)
    {
        var cached = _cache.Get<RouteDetailDto>(CacheKeys.Route(routeId));
        if (cached is not null) return cached;

        var route = await LoadRouteAsync(routeId, ct)
            ?? throw new NotFoundException("Route", routeId);

        var dto = MapDetail(route);
        _cache.Set(CacheKeys.Route(routeId), dto, CacheKeys.DefaultExpiry);
        return dto;
    }

    public async Task<RouteDetailDto> CreateRouteAsync(SaveRouteRequest request, CancellationToken ct = default)
    {
        await ValidateStopIdsExistAsync(request.Stops, ct);

        var route = new Route
        {
            RouteName = request.RouteName,
            Direction = request.Direction,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Routes.Add(route);
        await _db.SaveChangesAsync(ct);

        AddRouteStops(route.RouteId, request.Stops);
        await _db.SaveChangesAsync(ct);

        _cache.Remove(CacheKeys.RouteList());
        var created = await LoadRouteAsync(route.RouteId, ct)!;
        return MapDetail(created!);
    }

    public async Task<RouteDetailDto> UpdateRouteAsync(int routeId, SaveRouteRequest request, CancellationToken ct = default)
    {
        var route = await _db.Routes
            .Include(r => r.RouteStops)
            .FirstOrDefaultAsync(r => r.RouteId == routeId, ct)
            ?? throw new NotFoundException("Route", routeId);

        var hasActiveTrip = await _db.Trips
            .AnyAsync(t => t.RouteId == routeId && t.Status == McvBus.Domain.Enums.TripStatus.InProgress, ct);
        if (hasActiveTrip)
            throw new ConflictException("Cannot modify a route while a trip is in progress on it.");

        await ValidateStopIdsExistAsync(request.Stops, ct);

        route.RouteName = request.RouteName;
        route.Direction = request.Direction;
        route.IsActive = request.IsActive;

        // Transactionally replace the stop list
        _db.RouteStops.RemoveRange(route.RouteStops);
        AddRouteStops(routeId, request.Stops);

        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKeys.Route(routeId));
        _cache.Remove(CacheKeys.RouteList());

        var updated = await LoadRouteAsync(routeId, ct)!;
        return MapDetail(updated!);
    }

    public async Task DeleteRouteAsync(int routeId, int deletedByUserId, CancellationToken ct = default)
    {
        var route = await _db.Routes.FindAsync([routeId], ct)
            ?? throw new NotFoundException("Route", routeId);

        var hasFutureTrip = await _db.Trips
            .AnyAsync(t => t.RouteId == routeId
                        && t.Status == McvBus.Domain.Enums.TripStatus.Scheduled
                        && t.ScheduledStart > DateTime.UtcNow, ct);
        if (hasFutureTrip)
            throw new ConflictException("Cannot delete a route that has future scheduled trips.");

        route.DeletedAt = DateTime.UtcNow;
        route.DeletedBy = deletedByUserId;
        route.IsActive = false;

        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKeys.Route(routeId));
        _cache.Remove(CacheKeys.RouteList());
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private Task<Route?> LoadRouteAsync(int routeId, CancellationToken ct) =>
        _db.Routes
            .Include(r => r.RouteStops)
                .ThenInclude(rs => rs.Stop)
            .FirstOrDefaultAsync(r => r.RouteId == routeId, ct);

    private void AddRouteStops(int routeId, IReadOnlyList<RouteStopItem> stops)
    {
        foreach (var s in stops)
        {
            if (!TimeSpan.TryParse(s.ScheduledTime, out var time))
                throw new ValidationException(new Dictionary<string, string[]>
                {
                    [$"stops[{s.StopOrder}].scheduledTime"] = [$"'{s.ScheduledTime}' is not a valid time (HH:mm)."]
                });

            _db.RouteStops.Add(new RouteStop
            {
                RouteId = routeId,
                StopId = s.StopId,
                StopOrder = s.StopOrder,
                ScheduledTime = time,
            });
        }
    }

    private async Task ValidateStopIdsExistAsync(IReadOnlyList<RouteStopItem> stops, CancellationToken ct)
    {
        var ids = stops.Select(s => s.StopId).Distinct().ToList();
        var found = await _db.Stops
            .Where(s => ids.Contains(s.StopId))
            .Select(s => s.StopId)
            .ToListAsync(ct);
        var missing = ids.Except(found).ToList();
        if (missing.Count > 0)
            throw new NotFoundException($"Stops with ids {string.Join(", ", missing)} do not exist.");
    }

    private static RouteDetailDto MapDetail(Route r) => new(
        r.RouteId,
        r.RouteName,
        r.Direction,
        r.IsActive,
        r.RouteStops
            .OrderBy(rs => rs.StopOrder)
            .Select(rs => new RouteStopDto(
                rs.RouteStopId,
                rs.StopId,
                rs.Stop.StopName,
                rs.StopOrder,
                rs.ScheduledTime.ToString(@"hh\:mm")))
            .ToList());
}
