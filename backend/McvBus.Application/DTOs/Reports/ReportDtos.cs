namespace McvBus.Application.DTOs.Reports;

// ── Punctuality ───────────────────────────────────────────────────────────────

public record RouteOnTimeDto(int RouteId, string RouteName, double OnTimeRate, double AvgDelayMinutes);

public record PunctualityReportDto(
    int TotalTrips,
    int OnTimeTrips,
    double OnTimeRate,
    double AverageDelayMinutes,
    IReadOnlyList<RouteOnTimeDto> ByRoute
);

// ── Driver report ─────────────────────────────────────────────────────────────

public record DriverReportDto(
    int DriverId,
    string DriverName,
    int TotalTrips,
    double OnTimeRate,
    double AverageDelayMinutes,
    int IncidentCount,
    double AverageRating
);

// ── Route report ──────────────────────────────────────────────────────────────

public record StopDelayDto(int StopId, string StopName, double AvgDelayMinutes);

public record RouteReportDto(
    int RouteId,
    string RouteName,
    int TotalTrips,
    double OnTimeRate,
    IReadOnlyList<StopDelayDto> ByStop
);

// ── Attendance ────────────────────────────────────────────────────────────────

public record AttendanceReportDto(
    int TotalRecords,
    int PresentCount,
    int AbsentCount,
    int NotifiedAbsenceCount,
    double AttendanceRate,
    IReadOnlyList<AttendanceGroupDto> Groups
);

public record AttendanceGroupDto(string GroupKey, int Present, int Absent, int NotifiedAbsence);

// ── Incidents ─────────────────────────────────────────────────────────────────

public record IncidentTypeCountDto(string Type, int Count);
public record IncidentSeverityCountDto(int Severity, int Count);

public record IncidentsReportDto(
    int TotalIncidents,
    int OpenIncidents,
    double MeanTimeToResolutionMinutes,
    IReadOnlyList<IncidentTypeCountDto> ByType,
    IReadOnlyList<IncidentSeverityCountDto> BySeverity
);

// ── Dashboard ─────────────────────────────────────────────────────────────────

public record DashboardSummaryDto(
    int ActiveTrips,
    int DelayedTrips,
    int OpenIncidents,
    int PendingRequests,
    int BusesAvailable,
    int BusesOnTrip,
    int BusesUnderMaintenance,
    double TodayOnTimeRate,
    double AverageRatingLast7Days
);

public record DashboardAlertDto(
    string AlertType,
    int TripId,
    int? IncidentId,
    string Message,
    DateTime CreatedAt
);

// ── Audit logs ────────────────────────────────────────────────────────────────

public record AuditLogDto(
    long Id,
    int? UserId,
    string? UserName,
    string Action,
    string Entity,
    string EntityId,
    string? OldValues,
    string? NewValues,
    string? IpAddress,
    DateTime CreatedAt
);

public record AuditLogQuery(
    int? UserId,
    string? Entity,
    string? EntityId,
    string? Action,
    DateTime? From,
    DateTime? To,
    int Page = 1,
    int PageSize = 50
);

// ── Settings ──────────────────────────────────────────────────────────────────

public record SettingsDto(
    int DelayAlertThresholdMinutes,
    int DefaultGeofenceRadius,
    int LocationIntervalSeconds,
    int RatingWindowHours,
    int EtaCacheSeconds
);

public record UpdateSettingsRequest(
    int? DelayAlertThresholdMinutes,
    int? DefaultGeofenceRadius,
    int? LocationIntervalSeconds,
    int? RatingWindowHours,
    int? EtaCacheSeconds
);

public record AttendanceReportQuery(int? RouteId, string GroupBy = "day", DateOnly? From = null, DateOnly? To = null);
