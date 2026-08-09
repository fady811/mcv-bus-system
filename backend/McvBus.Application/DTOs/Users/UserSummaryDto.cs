namespace McvBus.Application.DTOs.Users;

public record UserSummaryDto(
    int UserId,
    string EmployeeNumber,
    string FullName,
    string? PhoneNumber,
    string Role,
    bool IsActive,
    DateTime? LastLoginAt
);
