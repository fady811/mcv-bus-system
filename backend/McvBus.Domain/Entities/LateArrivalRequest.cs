namespace McvBus.Domain.Entities;

public class LateArrivalRequest
{
    public int RequestId { get; set; }
    public TimeOnly ExpectedArrivalTime { get; set; }

    public Request Request { get; set; } = null!;
}
