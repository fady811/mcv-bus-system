using McvBus.Application.Common;
using McvBus.Application.DTOs.Reports;

namespace McvBus.Application.Interfaces;

public interface IReportService
{
    Task<PunctualityReportDto> GetPunctualityAsync(DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<DriverReportDto> GetDriverReportAsync(int driverId, DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<RouteReportDto> GetRouteReportAsync(int routeId, DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<AttendanceReportDto> GetAttendanceReportAsync(AttendanceReportQuery query, CancellationToken ct);
    Task<IncidentsReportDto> GetIncidentsReportAsync(DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<DashboardSummaryDto> GetDashboardSummaryAsync(CancellationToken ct);
    Task<IReadOnlyList<DashboardAlertDto>> GetDashboardAlertsAsync(CancellationToken ct);
    Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(AuditLogQuery query, CancellationToken ct);
    Task<SettingsDto> GetSettingsAsync(CancellationToken ct);
    Task UpdateSettingsAsync(UpdateSettingsRequest request, int actingUserId, CancellationToken ct);
}
