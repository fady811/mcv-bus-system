using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Buses;

public record BusDto(
    int BusId,
    string PlateNumber,
    int Capacity,
    bool IsBackup,
    BusStatus Status,
    DateTime CreatedAt
);
