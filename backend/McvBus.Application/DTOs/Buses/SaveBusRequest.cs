using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Buses;

public record SaveBusRequest(
    string PlateNumber,
    int Capacity,
    bool IsBackup,
    BusStatus Status
);
