namespace McvBus.Application.DTOs.Users;

public record UserDetailDto(
    int UserId,
    string EmployeeNumber,
    string FullName,
    string? PhoneNumber,
    string Role,
    IReadOnlyList<string> Permissions,
    int? DefaultStopId,
    bool CanSelectOwnRoute,
    bool IsActive,
    DateTime? LastLoginAt,
    DateTime CreatedAt,
    string RowVersion
);
