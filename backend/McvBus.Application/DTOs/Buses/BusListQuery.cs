using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Buses;

public record BusListQuery(BusStatus? Status, bool? IsBackup, string? Search);

public record BusAvailableQuery(DateTimeOffset At, bool? IsBackup);
