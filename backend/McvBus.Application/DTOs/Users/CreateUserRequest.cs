namespace McvBus.Application.DTOs.Users;

public record CreateUserRequest(
    string EmployeeNumber,
    string FullName,
    string? PhoneNumber,
    string RoleName,
    int? DefaultStopId,
    bool CanSelectOwnRoute,
    string InitialPassword
);
