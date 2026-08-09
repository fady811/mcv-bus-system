using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class Bus
{
    public int BusId { get; set; }
    public string PlateNumber { get; set; } = string.Empty;
    public int Capacity { get; set; }
    public bool IsBackup { get; set; }
    public BusStatus Status { get; set; } = BusStatus.Available;
    public DateTime CreatedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
    public int? DeletedBy { get; set; }
    public byte[]? RowVersion { get; set; }

    public User? Deleter { get; set; }
}
