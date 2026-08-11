using McvBus.Application.Common;
using McvBus.Application.DTOs.Buses;

namespace McvBus.Application.Interfaces;

public interface IBusService
{
    Task<PagedResult<BusDto>> GetBusesAsync(BusListQuery query, CancellationToken ct = default);
    Task<IReadOnlyList<BusDto>> GetAvailableBusesAsync(BusAvailableQuery query, CancellationToken ct = default);
    Task<BusDto> GetBusByIdAsync(int busId, CancellationToken ct = default);
    Task<BusDto> CreateBusAsync(SaveBusRequest request, CancellationToken ct = default);
    Task<BusDto> UpdateBusAsync(int busId, SaveBusRequest request, CancellationToken ct = default);
    Task DeleteBusAsync(int busId, int deletedByUserId, CancellationToken ct = default);
    Task<BusDto> PatchBusStatusAsync(int busId, PatchBusStatusRequest request, CancellationToken ct = default);
}
