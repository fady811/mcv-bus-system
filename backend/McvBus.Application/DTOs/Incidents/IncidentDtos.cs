using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Incidents;

public record ReportIncidentRequest(
    IncidentType IncidentType,
    byte Severity,
    string? Description,
    decimal? Latitude,
    decimal? Longitude
);

public record ResolveIncidentRequest(string ResolutionNotes);

public record IncidentListQuery(
    bool? IsResolved,
    byte? Severity,
    DateOnly? From,
    DateOnly? To,
    int? RouteId,
    int Page = 1,
    int PageSize = 20
);

public record IncidentSummaryDto(
    int IncidentId,
    int TripId,
    int RouteId,
    string RouteName,
    int DriverId,
    string DriverName,
    IncidentType IncidentType,
    byte Severity,
    string? Description,
    decimal? Latitude,
    decimal? Longitude,
    DateTime ReportedAt,
    bool IsResolved,
    int? ResolvedBy,
    string? ResolvedByName,
    DateTime? ResolvedAt,
    string? ResolutionNotes
);

public record IncidentDetailDto(
    int IncidentId,
    int TripId,
    string BusPlate,
    int RouteId,
    string RouteName,
    int DriverId,
    string DriverName,
    IncidentType IncidentType,
    byte Severity,
    string? Description,
    decimal? Latitude,
    decimal? Longitude,
    DateTime ReportedAt,
    bool IsResolved,
    int? ResolvedBy,
    string? ResolvedByName,
    DateTime? ResolvedAt,
    string? ResolutionNotes
);
