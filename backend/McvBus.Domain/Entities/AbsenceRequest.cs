using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class AbsenceRequest
{
    public int RequestId { get; set; }
    public int? TripId { get; set; }
    public AbsenceReason AbsenceReason { get; set; } = AbsenceReason.Other;

    public Request Request { get; set; } = null!;
    public Trip? Trip { get; set; }
}
