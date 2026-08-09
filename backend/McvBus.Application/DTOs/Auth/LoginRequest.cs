namespace McvBus.Application.DTOs.Auth;

public record LoginRequest(
    string EmployeeNumber,
    string Password,
    string? FcmToken,
    string? DeviceInfo);
