namespace McvBus.Domain.Entities;

public class StopChangeRequest
{
    public int RequestId { get; set; }
    public int RequestedStopId { get; set; }

    public Request Request { get; set; } = null!;
    public Stop Stop { get; set; } = null!;
}
