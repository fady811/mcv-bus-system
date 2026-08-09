using McvBus.Application.DTOs.Reports;

namespace McvBus.Application.Interfaces;

public interface IReportService
{
    Task<PunctualityReportDto> GetPunctualityAsync(CancellationToken ct);
    Task<DriverReportDto> GetDriverReportAsync(int driverId, CancellationToken ct);
    Task<RouteReportDto> GetRouteReportAsync(int routeId, CancellationToken ct);
    Task<AttendanceReportDto> GetAttendanceReportAsync(AttendanceReportQuery query, CancellationToken ct);
    Task<IncidentsReportDto> GetIncidentsReportAsync(CancellationToken ct);
    Task<DashboardSummaryDto> GetDashboardSummaryAsync(CancellationToken ct);
    Task<IReadOnlyList<DashboardAlertDto>> GetDashboardAlertsAsync(CancellationToken ct);
    Task<IReadOnlyList<AuditLogDto>> GetAuditLogsAsync(AuditLogQuery query, CancellationToken ct);
    Task<SettingsDto> GetSettingsAsync(CancellationToken ct);
    Task UpdateSettingsAsync(UpdateSettingsRequest request, int actingUserId, CancellationToken ct);
}
