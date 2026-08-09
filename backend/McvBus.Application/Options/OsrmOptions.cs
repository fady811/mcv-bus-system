namespace McvBus.Application.Options;

public class OsrmOptions
{
    public const string Section = "Osrm";

    public string BaseUrl { get; init; } = string.Empty;
    public int TimeoutSeconds { get; init; } = 10;
}
