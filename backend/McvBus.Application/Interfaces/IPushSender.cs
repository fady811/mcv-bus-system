namespace McvBus.Application.Interfaces;

public record PushResult(bool Success, string? MessageId, string? FailureCode, bool IsInvalidToken);

public interface IPushSender
{
    Task<PushResult> SendAsync(
        string fcmToken,
        string title,
        string body,
        IReadOnlyDictionary<string, string>? data,
        CancellationToken ct = default);

    // Results are in the same order as fcmTokens.
    Task<IReadOnlyList<PushResult>> SendBatchAsync(
        IReadOnlyList<string> fcmTokens,
        string title,
        string body,
        IReadOnlyDictionary<string, string>? data,
        CancellationToken ct = default);
}
