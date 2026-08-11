using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Requests;

public record SubmitRequestRequest(
    RequestType RequestType,
    DateOnly TargetDate,
    string? Reason,
    // RouteChange
    int? RequestedRouteId,
    int? RequestedStopId,
    // Absence
    AbsenceReason? AbsenceReason,
    // LateArrival
    TimeOnly? ExpectedArrivalTime,
    // TemporaryStopChange — also uses RequestedStopId
    int? TargetStopId
);

public record RequestDto(
    int RequestId,
    int UserId,
    string EmployeeName,
    RequestType RequestType,
    DateOnly TargetDate,
    string? Reason,
    RequestStatus Status,
    int? ReviewedBy,
    string? ReviewedByName,
    DateTime? ReviewedAt,
    string? AdminNote,
    DateTime CreatedAt,
    string? RowVersion,
    // Subtype details — null if not applicable
    int? RequestedRouteId,
    int? RequestedStopId,
    AbsenceReason? AbsenceReason,
    TimeOnly? ExpectedArrivalTime
);

public record RequestListQuery(
    RequestStatus? Status,
    RequestType? RequestType,
    int? RouteId,
    DateOnly? Date,
    string? Search,
    int Page = 1,
    int PageSize = 20
);

public record RequestMyQuery(
    RequestStatus? Status,
    DateOnly? From,
    DateOnly? To,
    int Page = 1,
    int PageSize = 20
);

public record ReviewRequestRequest(string? AdminNote);

public record BulkReviewRequest(
    IReadOnlyList<int> RequestIds,
    string Decision,
    string? AdminNote
);

public record BulkReviewItemResult(int RequestId, bool Success, string? Error);

public record BulkReviewResult(IReadOnlyList<BulkReviewItemResult> Items);

public record PendingCountDto(int Count);
