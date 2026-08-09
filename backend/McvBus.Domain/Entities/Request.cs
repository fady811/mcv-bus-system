using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class Request
{
    public int RequestId { get; set; }
    public int UserId { get; set; }
    public RequestType RequestType { get; set; }
    public DateOnly TargetDate { get; set; }
    public string? Reason { get; set; }
    public RequestStatus Status { get; set; } = RequestStatus.Pending;
    public int? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? AdminNote { get; set; }
    public DateTime CreatedAt { get; set; }
    public byte[]? RowVersion { get; set; }

    public User User { get; set; } = null!;
    public User? Reviewer { get; set; }

    public RouteChangeRequest? RouteChange { get; set; }
    public AbsenceRequest? Absence { get; set; }
    public LateArrivalRequest? LateArrival { get; set; }
    public StopChangeRequest? StopChange { get; set; }
}
