using McvBus.Application.Common;
using McvBus.Application.DTOs.Incidents;

namespace McvBus.Application.Interfaces;

public interface IIncidentService
{
    Task<IncidentSummaryDto> ReportIncidentAsync(int tripId, ReportIncidentRequest request, int driverUserId, CancellationToken ct);
    Task<PagedResult<IncidentSummaryDto>> GetIncidentsAsync(IncidentListQuery query, CancellationToken ct);
    Task<IncidentDetailDto> GetIncidentAsync(int incidentId, CancellationToken ct);
    Task<IncidentSummaryDto> ResolveIncidentAsync(int incidentId, ResolveIncidentRequest request, int resolvedByUserId, CancellationToken ct);
}
