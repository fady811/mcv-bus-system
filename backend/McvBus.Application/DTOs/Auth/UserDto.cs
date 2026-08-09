namespace McvBus.Application.DTOs.Auth;

public record UserDto(
    int UserId,
    string FullName,
    string EmployeeNumber,
    string Role,
    IReadOnlyList<string> Permissions,
    int? DefaultStopId,
    bool CanSelectOwnRoute);
