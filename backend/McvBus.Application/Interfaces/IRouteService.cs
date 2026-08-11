using McvBus.Application.Common;
using McvBus.Application.DTOs.Routes;

namespace McvBus.Application.Interfaces;

public interface IRouteService
{
    Task<PagedResult<RouteSummaryDto>> GetRoutesAsync(RouteListQuery query, CancellationToken ct = default);
    Task<RouteDetailDto> GetRouteByIdAsync(int routeId, CancellationToken ct = default);
    Task<RouteDetailDto> CreateRouteAsync(SaveRouteRequest request, CancellationToken ct = default);
    Task<RouteDetailDto> UpdateRouteAsync(int routeId, SaveRouteRequest request, CancellationToken ct = default);
    Task DeleteRouteAsync(int routeId, int deletedByUserId, CancellationToken ct = default);
}
