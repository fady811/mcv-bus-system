using McvBus.Application.Common;
using McvBus.Application.DTOs.Requests;
using McvBus.Application.Interfaces;
using McvBus.Domain.Constants;
using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace McvBus.Application.Services;

public class RequestService : IRequestService
{
    private readonly AppDbContext _db;
    private readonly INotificationService _notifications;
    private readonly ITrackingHubContext _hub;

    public RequestService(AppDbContext db, INotificationService notifications, ITrackingHubContext hub)
    {
        _db = db;
        _notifications = notifications;
        _hub = hub;
    }

    public async Task<RequestDto> SubmitRequestAsync(SubmitRequestRequest req, int userId, CancellationToken ct)
    {
        // Duplicate detection: one pending request of the same type per date per user.
        var duplicate = await _db.Requests.AnyAsync(
            r => r.UserId == userId
              && r.RequestType == req.RequestType
              && r.TargetDate == req.TargetDate
              && r.Status == RequestStatus.Pending,
            ct);

        if (duplicate)
            throw new ConflictException(
                "A pending request of this type already exists for this date.",
                ErrorCodes.DuplicateRequest);

        await ValidateSubtypeAsync(req, userId, ct);

        var request = new Request
        {
            UserId = userId,
            RequestType = req.RequestType,
            TargetDate = req.TargetDate,
            Reason = req.Reason,
            Status = RequestStatus.Pending,
            CreatedAt = DateTime.UtcNow,
        };
        _db.Requests.Add(request);
        await _db.SaveChangesAsync(ct); // need RequestId before inserting subtype

        await CreateSubtypeAsync(request.RequestId, req, ct);
        await _db.SaveChangesAsync(ct);

        var dto = await LoadDtoAsync(request.RequestId, ct)
            ?? throw new NotFoundException("Request", request.RequestId);

        var requester = await _db.Users
            .Where(u => u.UserId == userId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(ct) ?? string.Empty;

        _ = _hub.SendRequestSubmittedAsync(new RequestSubmittedPayload(
            dto.RequestId, requester, req.RequestType.ToString()), ct);

        return dto;
    }

    public async Task<IReadOnlyList<RequestDto>> GetMyRequestsAsync(int userId, RequestMyQuery query, CancellationToken ct)
    {
        var q = _db.Requests.Where(r => r.UserId == userId);

        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);
        if (query.From.HasValue)   q = q.Where(r => r.TargetDate >= query.From.Value);
        if (query.To.HasValue)     q = q.Where(r => r.TargetDate <= query.To.Value);

        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        var requests = await q
            .OrderByDescending(r => r.CreatedAt)
            .Skip((page - 1) * size)
            .Take(size)
            .Include(r => r.User)
            .Include(r => r.Reviewer)
            .Include(r => r.RouteChange)
            .Include(r => r.Absence)
            .Include(r => r.LateArrival)
            .Include(r => r.StopChange)
            .ToListAsync(ct);

        return requests.Select(MapDto).ToList();
    }

    public async Task<PagedResult<RequestDto>> GetAdminQueueAsync(RequestListQuery query, CancellationToken ct)
    {
        var q = _db.Requests.AsQueryable();

        if (query.Status.HasValue)      q = q.Where(r => r.Status == query.Status.Value);
        if (query.RequestType.HasValue) q = q.Where(r => r.RequestType == query.RequestType.Value);
        if (query.Date.HasValue)        q = q.Where(r => r.TargetDate == query.Date.Value);
        if (!string.IsNullOrWhiteSpace(query.Search))
            q = q.Where(r => r.User.FullName.Contains(query.Search)
                           || r.User.EmployeeNumber.Contains(query.Search));
        if (query.RouteId.HasValue)
            q = q.Where(r =>
                r.RouteChange != null && r.RouteChange.RequestedRouteId == query.RouteId.Value);

        var totalCount = await q.CountAsync(ct);
        var page = Math.Max(1, query.Page);
        var size = Math.Clamp(query.PageSize, 1, 100);

        // Oldest pending first (as specified); non-pending requests sorted newest first.
        var requests = await q
            .OrderBy(r => r.Status == RequestStatus.Pending ? 0 : 1)
            .ThenBy(r => r.CreatedAt)
            .Skip((page - 1) * size)
            .Take(size)
            .Include(r => r.User)
            .Include(r => r.Reviewer)
            .Include(r => r.RouteChange)
            .Include(r => r.Absence)
            .Include(r => r.LateArrival)
            .Include(r => r.StopChange)
            .ToListAsync(ct);

        return new PagedResult<RequestDto>
        {
            Items = requests.Select(MapDto).ToList(),
            TotalCount = totalCount,
            Page = page,
            PageSize = size,
        };
    }

    public Task<int> GetPendingCountAsync(CancellationToken ct) =>
        _db.Requests.CountAsync(r => r.Status == RequestStatus.Pending, ct);

    public async Task WithdrawRequestAsync(int requestId, int userId, CancellationToken ct)
    {
        var request = await _db.Requests.FindAsync([requestId], ct)
            ?? throw new NotFoundException("Request", requestId);

        if (request.UserId != userId)
            throw new ForbiddenException("You can only withdraw your own requests.");

        if (request.Status != RequestStatus.Pending)
            throw new ConflictException(
                "Only pending requests can be withdrawn.",
                ErrorCodes.AlreadyReviewed);

        request.Status = RequestStatus.Cancelled;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<RequestDto> ApproveRequestAsync(
        int requestId, ReviewRequestRequest reviewReq, string? ifMatch, int reviewedByUserId, CancellationToken ct)
    {
        var request = await LoadFullRequestAsync(requestId, ct)
            ?? throw new NotFoundException("Request", requestId);

        CheckIfMatch(request, ifMatch);
        EnsureReviewable(request);

        request.Status = RequestStatus.Approved;
        request.ReviewedBy = reviewedByUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.AdminNote = reviewReq.AdminNote;

        await ApplyApprovalSideEffectsAsync(request, ct);

        await _db.SaveChangesAsync(ct);

        await _notifications.NotifyUserAsync(
            request.UserId, NotificationType.Approval,
            "Request approved", $"Your {request.RequestType} request for {request.TargetDate:yyyy-MM-dd} has been approved.",
            "Request", requestId, ct);

        return MapDto(request);
    }

    public async Task<RequestDto> RejectRequestAsync(
        int requestId, ReviewRequestRequest reviewReq, string? ifMatch, int reviewedByUserId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(reviewReq.AdminNote))
            throw new ValidationException(new Dictionary<string, string[]>
            {
                ["adminNote"] = ["adminNote is required when rejecting a request."]
            });

        var request = await LoadFullRequestAsync(requestId, ct)
            ?? throw new NotFoundException("Request", requestId);

        CheckIfMatch(request, ifMatch);
        EnsureReviewable(request);

        request.Status = RequestStatus.Rejected;
        request.ReviewedBy = reviewedByUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.AdminNote = reviewReq.AdminNote;

        await _db.SaveChangesAsync(ct);

        await _notifications.NotifyUserAsync(
            request.UserId, NotificationType.Approval,
            "Request rejected", $"Your {request.RequestType} request for {request.TargetDate:yyyy-MM-dd} has been rejected.",
            "Request", requestId, ct);

        return MapDto(request);
    }

    public async Task<BulkReviewResult> BulkReviewAsync(BulkReviewRequest bulkReq, int reviewedByUserId, CancellationToken ct)
    {
        var items = new List<BulkReviewItemResult>();

        foreach (var requestId in bulkReq.RequestIds.Distinct())
        {
            try
            {
                var reviewReq = new ReviewRequestRequest(bulkReq.AdminNote);
                if (bulkReq.Decision.Equals("approve", StringComparison.OrdinalIgnoreCase))
                    await ApproveRequestAsync(requestId, reviewReq, null, reviewedByUserId, ct);
                else
                    await RejectRequestAsync(requestId, reviewReq, null, reviewedByUserId, ct);

                items.Add(new BulkReviewItemResult(requestId, true, null));
            }
            catch (Exception ex) when (ex is NotFoundException or ConflictException or ValidationException)
            {
                items.Add(new BulkReviewItemResult(requestId, false, ex.Message));
            }
        }

        return new BulkReviewResult(items);
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private async Task ValidateSubtypeAsync(SubmitRequestRequest req, int userId, CancellationToken ct)
    {
        switch (req.RequestType)
        {
            case RequestType.RouteChange:
                if (!req.RequestedRouteId.HasValue || !req.RequestedStopId.HasValue)
                    throw new ValidationException(new Dictionary<string, string[]>
                    {
                        ["requestedRouteId"] = ["Required for RouteChange."],
                        ["requestedStopId"]  = ["Required for RouteChange."],
                    });

                var stopOnRoute = await _db.RouteStops.AnyAsync(
                    rs => rs.RouteId == req.RequestedRouteId.Value && rs.StopId == req.RequestedStopId.Value, ct);
                if (!stopOnRoute)
                    throw new ValidationException(new Dictionary<string, string[]>
                    {
                        ["requestedStopId"] = ["Stop does not belong to the requested route."]
                    });
                break;

            case RequestType.Absence:
                // TargetDate uniqueness already checked via duplicate detection above.
                break;

            case RequestType.LateArrival:
                if (!req.ExpectedArrivalTime.HasValue)
                    throw new ValidationException(new Dictionary<string, string[]>
                    {
                        ["expectedArrivalTime"] = ["Required for LateArrival."]
                    });
                if (req.TargetDate < DateOnly.FromDateTime(DateTime.UtcNow))
                    throw new ValidationException(new Dictionary<string, string[]>
                    {
                        ["targetDate"] = ["Target date must be today or in the future."]
                    });
                break;

            case RequestType.TemporaryStopChange:
                var stopId = req.TargetStopId ?? req.RequestedStopId;
                if (!stopId.HasValue)
                    throw new ValidationException(new Dictionary<string, string[]>
                    {
                        ["targetStopId"] = ["Required for TemporaryStopChange."]
                    });

                var employeeHasStop = await _db.EmployeeRoutes.AnyAsync(
                    er => er.UserId == userId && er.StopId == stopId.Value, ct);
                if (!employeeHasStop)
                {
                    // Also accept any stop on the employee's assigned route.
                    var employeeRouteIds = await _db.EmployeeRoutes
                        .Where(er => er.UserId == userId)
                        .Select(er => er.RouteId)
                        .ToListAsync(ct);
                    var stopOnEmployeeRoute = await _db.RouteStops.AnyAsync(
                        rs => employeeRouteIds.Contains(rs.RouteId) && rs.StopId == stopId.Value, ct);
                    if (!stopOnEmployeeRoute)
                        throw new ValidationException(new Dictionary<string, string[]>
                        {
                            ["targetStopId"] = ["Stop is not on your assigned route."]
                        });
                }
                break;
        }
    }

    private async Task CreateSubtypeAsync(int requestId, SubmitRequestRequest req, CancellationToken ct)
    {
        switch (req.RequestType)
        {
            case RequestType.RouteChange:
                _db.RouteChangeRequests.Add(new RouteChangeRequest
                {
                    RequestId = requestId,
                    RequestedRouteId = req.RequestedRouteId!.Value,
                    RequestedStopId = req.RequestedStopId!.Value,
                });
                break;

            case RequestType.Absence:
                _db.AbsenceRequests.Add(new AbsenceRequest
                {
                    RequestId = requestId,
                    AbsenceReason = req.AbsenceReason ?? AbsenceReason.Other,
                });
                break;

            case RequestType.LateArrival:
                _db.LateArrivalRequests.Add(new LateArrivalRequest
                {
                    RequestId = requestId,
                    ExpectedArrivalTime = req.ExpectedArrivalTime!.Value,
                });
                break;

            case RequestType.TemporaryStopChange:
                var stopId = req.TargetStopId ?? req.RequestedStopId;
                _db.StopChangeRequests.Add(new StopChangeRequest
                {
                    RequestId = requestId,
                    RequestedStopId = stopId!.Value,
                });
                break;
        }
        await Task.CompletedTask;
    }

    private async Task ApplyApprovalSideEffectsAsync(Request request, CancellationToken ct)
    {
        // TemporaryStopChange: date-scoped override only.
        // The approved request itself becomes the override record — no separate table needed.
        // Query-time logic reads approved requests for a given date when resolving employee placement.

        if (request.RequestType == RequestType.RouteChange)
        {
            // RouteChange is a *permanent* reassignment (per API spec RequestType table),
            // so it replaces the employee's EmployeeRoutes assignment, mirroring
            // UserService.UpdateUserRoutesAsync's replace-all pattern.
            var routeChange = request.RouteChange
                ?? await _db.RouteChangeRequests.FindAsync([request.RequestId], ct);

            if (routeChange is not null)
            {
                var existing = await _db.EmployeeRoutes
                    .Where(er => er.UserId == request.UserId)
                    .ToListAsync(ct);
                _db.EmployeeRoutes.RemoveRange(existing);

                _db.EmployeeRoutes.Add(new EmployeeRoute
                {
                    UserId = request.UserId,
                    RouteId = routeChange.RequestedRouteId,
                    StopId = routeChange.RequestedStopId,
                    AssignedByAdmin = true,
                    CreatedAt = DateTime.UtcNow,
                });
            }
        }

        if (request.RequestType == RequestType.Absence)
        {
            // Pre-set attendance to NotifiedAbsence for the trip on the employee's route on that date.
            var absenceDetail = request.Absence
                ?? await _db.AbsenceRequests.FindAsync([request.RequestId], ct);

            var tripId = absenceDetail?.TripId;
            if (!tripId.HasValue)
            {
                // Try to find the trip for that date on any of the employee's routes.
                var routeIds = await _db.EmployeeRoutes
                    .Where(er => er.UserId == request.UserId)
                    .Select(er => er.RouteId)
                    .ToListAsync(ct);

                tripId = await _db.Trips
                    .Where(t => routeIds.Contains(t.RouteId)
                             && t.TripDate == request.TargetDate
                             && t.Status != TripStatus.Cancelled)
                    .Select(t => (int?)t.TripId)
                    .FirstOrDefaultAsync(ct);
            }

            if (tripId.HasValue)
            {
                var attendance = await _db.TripAttendances
                    .FirstOrDefaultAsync(a => a.TripId == tripId.Value && a.UserId == request.UserId, ct);

                if (attendance is null)
                {
                    _db.TripAttendances.Add(new TripAttendance
                    {
                        TripId = tripId.Value,
                        UserId = request.UserId,
                        Status = AttendanceStatus.NotifiedAbsence,
                    });
                }
                else if (attendance.Status != AttendanceStatus.NotifiedAbsence)
                {
                    attendance.Status = AttendanceStatus.NotifiedAbsence;
                }
            }
        }
    }

    private static void CheckIfMatch(Request request, string? ifMatch)
    {
        if (string.IsNullOrEmpty(ifMatch)) return;

        var currentVersion = request.RowVersion is null
            ? null
            : Convert.ToBase64String(request.RowVersion);

        // Strip surrounding quotes if present (HTTP ETag format).
        var submitted = ifMatch.Trim('"');
        if (currentVersion != submitted)
            throw new ConcurrencyConflictException(
                "The request was modified by another process.",
                currentVersion ?? "",
                []);
    }

    private static void EnsureReviewable(Request request)
    {
        if (request.Status != RequestStatus.Pending)
            throw new ConflictException(
                "This request has already been reviewed.",
                ErrorCodes.AlreadyReviewed);

        if (request.TargetDate < DateOnly.FromDateTime(DateTime.UtcNow))
            throw new ConflictException(
                "The target date for this request has already passed.",
                ErrorCodes.AlreadyReviewed);
    }

    private async Task<Request?> LoadFullRequestAsync(int requestId, CancellationToken ct) =>
        await _db.Requests
            .Include(r => r.User)
            .Include(r => r.Reviewer)
            .Include(r => r.RouteChange)
            .Include(r => r.Absence)
            .Include(r => r.LateArrival)
            .Include(r => r.StopChange)
            .FirstOrDefaultAsync(r => r.RequestId == requestId, ct);

    private async Task<RequestDto?> LoadDtoAsync(int requestId, CancellationToken ct)
    {
        var r = await LoadFullRequestAsync(requestId, ct);
        return r is null ? null : MapDto(r);
    }

    private static RequestDto MapDto(Request r) => new(
        r.RequestId,
        r.UserId,
        r.User?.FullName ?? "",
        r.RequestType,
        r.TargetDate,
        r.Reason,
        r.Status,
        r.ReviewedBy,
        r.Reviewer?.FullName,
        r.ReviewedAt,
        r.AdminNote,
        r.CreatedAt,
        r.RowVersion is null ? null : Convert.ToBase64String(r.RowVersion),
        r.RouteChange?.RequestedRouteId,
        r.RouteChange?.RequestedStopId ?? r.StopChange?.RequestedStopId,
        r.Absence?.AbsenceReason,
        r.LateArrival?.ExpectedArrivalTime
    );
}
