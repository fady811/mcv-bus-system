namespace McvBus.Application.Options;

public class JwtOptions
{
    public const string Section = "Jwt";

    public string Issuer { get; init; } = string.Empty;
    public string Audience { get; init; } = string.Empty;
    public string SecretKey { get; init; } = string.Empty;
    public int AccessTokenMinutes { get; init; } = 5;
    public int RefreshTokenDays { get; init; } = 30;
}
