using McvBus.Application.Common;
using McvBus.Application.DTOs.Buses;
using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class BusService : IBusService
{
    private readonly AppDbContext _db;

    public BusService(AppDbContext db) => _db = db;

    public async Task<PagedResult<BusDto>> GetBusesAsync(BusListQuery query, CancellationToken ct = default)
    {
        var q = _db.Buses.AsQueryable();

        if (query.Status.HasValue)
            q = q.Where(b => b.Status == query.Status.Value);

        if (query.IsBackup.HasValue)
            q = q.Where(b => b.IsBackup == query.IsBackup.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.ToLower();
            q = q.Where(b => b.PlateNumber.ToLower().Contains(s));
        }

        var totalCount = await q.CountAsync(ct);
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var items = await q
            .OrderBy(b => b.PlateNumber)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(b => new BusDto(b.BusId, b.PlateNumber, b.Capacity, b.IsBackup, b.Status, b.CreatedAt))
            .ToListAsync(ct);

        return new PagedResult<BusDto>
        {
            Items = items,
            TotalCount = totalCount,
            Page = page,
            PageSize = size,
        };
    }

    public async Task<IReadOnlyList<BusDto>> GetAvailableBusesAsync(BusAvailableQuery query, CancellationToken ct = default)
    {
        var at = query.At.UtcDateTime;

        // Exclude buses that are currently OnTrip at the requested time
        var busyBusIds = await _db.Trips
            .Where(t => t.Status == TripStatus.InProgress
                     || (t.Status == TripStatus.Scheduled && t.ScheduledStart <= at))
            .Select(t => t.BusId)
            .Distinct()
            .ToListAsync(ct);

        var q = _db.Buses
            .Where(b => b.Status == BusStatus.Available && !busyBusIds.Contains(b.BusId));

        if (query.IsBackup.HasValue)
            q = q.Where(b => b.IsBackup == query.IsBackup.Value);

        return await q
            .OrderBy(b => b.PlateNumber)
            .Select(b => new BusDto(b.BusId, b.PlateNumber, b.Capacity, b.IsBackup, b.Status, b.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<BusDto> GetBusByIdAsync(int busId, CancellationToken ct = default)
    {
        var bus = await _db.Buses.FindAsync([busId], ct)
            ?? throw new NotFoundException("Bus", busId);
        return Map(bus);
    }

    public async Task<BusDto> CreateBusAsync(SaveBusRequest request, CancellationToken ct = default)
    {
        var duplicate = await _db.Buses
            .IgnoreQueryFilters()
            .AnyAsync(b => b.PlateNumber == request.PlateNumber && b.DeletedAt == null, ct);
        if (duplicate)
            throw new ConflictException($"A bus with plate number '{request.PlateNumber}' already exists.");

        var bus = new Bus
        {
            PlateNumber = request.PlateNumber,
            Capacity = request.Capacity,
            IsBackup = request.IsBackup,
            Status = request.Status,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Buses.Add(bus);
        await _db.SaveChangesAsync(ct);
        return Map(bus);
    }

    public async Task<BusDto> UpdateBusAsync(int busId, SaveBusRequest request, CancellationToken ct = default)
    {
        var bus = await _db.Buses.FindAsync([busId], ct)
            ?? throw new NotFoundException("Bus", busId);

        var duplicate = await _db.Buses
            .IgnoreQueryFilters()
            .AnyAsync(b => b.PlateNumber == request.PlateNumber
                        && b.DeletedAt == null
                        && b.BusId != busId, ct);
        if (duplicate)
            throw new ConflictException($"A bus with plate number '{request.PlateNumber}' already exists.");

        bus.PlateNumber = request.PlateNumber;
        bus.Capacity = request.Capacity;
        bus.IsBackup = request.IsBackup;
        bus.Status = request.Status;

        await _db.SaveChangesAsync(ct);
        return Map(bus);
    }

    public async Task DeleteBusAsync(int busId, int deletedByUserId, CancellationToken ct = default)
    {
        var bus = await _db.Buses.FindAsync([busId], ct)
            ?? throw new NotFoundException("Bus", busId);

        var onActiveTrip = await _db.Trips
            .AnyAsync(t => t.BusId == busId && t.Status == TripStatus.InProgress, ct);
        if (onActiveTrip)
            throw new ConflictException("Cannot delete a bus that is currently on an active trip.",
                ErrorCodes.BusUnavailable);

        bus.DeletedAt = DateTime.UtcNow;
        bus.DeletedBy = deletedByUserId;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<BusDto> PatchBusStatusAsync(int busId, PatchBusStatusRequest request, CancellationToken ct = default)
    {
        var bus = await _db.Buses.FindAsync([busId], ct)
            ?? throw new NotFoundException("Bus", busId);
        bus.Status = request.Status;
        await _db.SaveChangesAsync(ct);
        return Map(bus);
    }

    private static BusDto Map(Bus b) =>
        new(b.BusId, b.PlateNumber, b.Capacity, b.IsBackup, b.Status, b.CreatedAt);
}
