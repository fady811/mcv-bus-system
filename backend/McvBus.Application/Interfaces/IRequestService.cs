using McvBus.Application.Common;
using McvBus.Application.DTOs.Requests;

namespace McvBus.Application.Interfaces;

public interface IRequestService
{
    Task<RequestDto> SubmitRequestAsync(SubmitRequestRequest request, int userId, CancellationToken ct);
    Task<IReadOnlyList<RequestDto>> GetMyRequestsAsync(int userId, RequestMyQuery query, CancellationToken ct);
    Task<PagedResult<RequestDto>> GetAdminQueueAsync(RequestListQuery query, CancellationToken ct);
    Task<int> GetPendingCountAsync(CancellationToken ct);
    Task WithdrawRequestAsync(int requestId, int userId, CancellationToken ct);
    Task<RequestDto> ApproveRequestAsync(int requestId, ReviewRequestRequest request, string? ifMatch, int reviewedByUserId, CancellationToken ct);
    Task<RequestDto> RejectRequestAsync(int requestId, ReviewRequestRequest request, string? ifMatch, int reviewedByUserId, CancellationToken ct);
    Task<BulkReviewResult> BulkReviewAsync(BulkReviewRequest request, int reviewedByUserId, CancellationToken ct);
}
