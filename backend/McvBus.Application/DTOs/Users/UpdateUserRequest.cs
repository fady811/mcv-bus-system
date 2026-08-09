namespace McvBus.Application.DTOs.Users;

public record UpdateUserRequest(
    string FullName,
    string? PhoneNumber,
    string RoleName,
    int? DefaultStopId,
    bool CanSelectOwnRoute,
    bool IsActive
);
