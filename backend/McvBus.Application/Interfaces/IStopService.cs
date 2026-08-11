using McvBus.Application.Common;
using McvBus.Application.DTOs.Stops;

namespace McvBus.Application.Interfaces;

public interface IStopService
{
    Task<PagedResult<StopDto>> GetStopsAsync(StopListQuery query, CancellationToken ct = default);
    Task<StopDto> GetStopByIdAsync(int stopId, CancellationToken ct = default);
    Task<StopDto> CreateStopAsync(SaveStopRequest request, CancellationToken ct = default);
    Task<StopDto> UpdateStopAsync(int stopId, SaveStopRequest request, CancellationToken ct = default);
    Task DeleteStopAsync(int stopId, int deletedByUserId, CancellationToken ct = default);
}
