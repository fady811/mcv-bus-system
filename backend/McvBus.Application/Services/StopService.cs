using McvBus.Application.Common;
using McvBus.Application.DTOs.Stops;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class StopService : IStopService
{
    private readonly AppDbContext _db;
    private readonly ICacheService _cache;

    public StopService(AppDbContext db, ICacheService cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<PagedResult<StopDto>> GetStopsAsync(StopListQuery query, CancellationToken ct = default)
    {
        var all = _cache.Get<IReadOnlyList<StopDto>>(CacheKeys.StopList());
        if (all is null)
        {
            all = await _db.Stops
                .OrderBy(s => s.StopName)
                .Select(s => new StopDto(s.StopId, s.StopName, s.Latitude, s.Longitude, s.GeofenceRadius))
                .ToListAsync(ct);
            _cache.Set(CacheKeys.StopList(), all, CacheKeys.DefaultExpiry);
        }

        IEnumerable<StopDto> result = all;

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.ToLower();
            result = result.Where(st => st.StopName.ToLower().Contains(s));
        }

        if (query.NearLat.HasValue && query.NearLng.HasValue && query.RadiusKm.HasValue)
        {
            var lat = (double)query.NearLat.Value;
            var lng = (double)query.NearLng.Value;
            var r = (double)query.RadiusKm.Value;
            result = result.Where(st => HaversineKm(lat, lng, (double)st.Latitude, (double)st.Longitude) <= r);
        }

        var filtered = result.ToList();
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        return new PagedResult<StopDto>
        {
            Items = filtered.Skip((page - 1) * size).Take(size).ToList(),
            TotalCount = filtered.Count,
            Page = page,
            PageSize = size,
        };
    }

    public async Task<StopDto> GetStopByIdAsync(int stopId, CancellationToken ct = default)
    {
        var stop = await _db.Stops.FindAsync([stopId], ct)
            ?? throw new NotFoundException("Stop", stopId);
        return Map(stop);
    }

    public async Task<StopDto> CreateStopAsync(SaveStopRequest request, CancellationToken ct = default)
    {
        var stop = new Stop
        {
            StopName = request.StopName,
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            GeofenceRadius = request.GeofenceRadius,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Stops.Add(stop);
        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKeys.StopList());
        return Map(stop);
    }

    public async Task<StopDto> UpdateStopAsync(int stopId, SaveStopRequest request, CancellationToken ct = default)
    {
        var stop = await _db.Stops.FindAsync([stopId], ct)
            ?? throw new NotFoundException("Stop", stopId);

        stop.StopName = request.StopName;
        stop.Latitude = request.Latitude;
        stop.Longitude = request.Longitude;
        stop.GeofenceRadius = request.GeofenceRadius;

        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKeys.StopList());
        _cache.Remove(CacheKeys.Stop(stopId));
        return Map(stop);
    }

    public async Task DeleteStopAsync(int stopId, int deletedByUserId, CancellationToken ct = default)
    {
        var stop = await _db.Stops.FindAsync([stopId], ct)
            ?? throw new NotFoundException("Stop", stopId);

        // 409 if referenced by any non-deleted route
        var referencedByActiveRoute = await _db.RouteStops
            .IgnoreQueryFilters()
            .AnyAsync(rs => rs.StopId == stopId
                         && rs.Route.DeletedAt == null, ct);
        if (referencedByActiveRoute)
            throw new ConflictException("Cannot delete a stop that is referenced by an existing route.");

        stop.DeletedAt = DateTime.UtcNow;
        stop.DeletedBy = deletedByUserId;
        await _db.SaveChangesAsync(ct);
        _cache.Remove(CacheKeys.StopList());
        _cache.Remove(CacheKeys.Stop(stopId));
    }

    private static StopDto Map(Stop s) =>
        new(s.StopId, s.StopName, s.Latitude, s.Longitude, s.GeofenceRadius);

    private static double HaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double R = 6371.0;
        var dLat = ToRad(lat2 - lat1);
        var dLon = ToRad(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2))
              * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return R * 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    private static double ToRad(double deg) => deg * Math.PI / 180.0;
}
