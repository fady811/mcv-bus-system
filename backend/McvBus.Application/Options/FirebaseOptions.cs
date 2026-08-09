namespace McvBus.Application.Options;

public class FirebaseOptions
{
    public const string Section = "Firebase";

    public string CredentialFilePath { get; init; } = string.Empty;
    public string ProjectId { get; init; } = string.Empty;
}
