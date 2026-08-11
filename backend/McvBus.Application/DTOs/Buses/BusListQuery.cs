using McvBus.Domain.Enums;

namespace McvBus.Application.DTOs.Buses;

public record BusListQuery(
    BusStatus? Status,
    bool? IsBackup,
    string? Search,
    int Page = 1,
    int PageSize = 25
);

public record BusAvailableQuery(DateTimeOffset At, bool? IsBackup);
