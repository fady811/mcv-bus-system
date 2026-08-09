namespace McvBus.Application.DTOs.Auth;

public record LoginResponse(
    string AccessToken,
    string RefreshToken,
    int ExpiresIn,
    UserDto User);
