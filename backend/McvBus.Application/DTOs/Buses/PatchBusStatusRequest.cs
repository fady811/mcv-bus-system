using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Buses;

public record PatchBusStatusRequest(BusStatus Status, string? Note);
