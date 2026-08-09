using FirebaseAdmin;
using FirebaseAdmin.Messaging;
using Google.Apis.Auth.OAuth2;
using McvBus.Application.Interfaces;
using McvBus.Application.Options;
using Microsoft.Extensions.Options;

namespace McvBus.Application.Services;

public class FirebasePushSender : IPushSender
{
    private static readonly object InitLock = new();
    private static bool _initialized;

    private const int MaxRetries = 3;

    public FirebasePushSender(IOptions<FirebaseOptions> options)
    {
        var opts = options.Value;
        if (!_initialized)
        {
            lock (InitLock)
            {
                if (!_initialized && FirebaseApp.DefaultInstance is null
                    && !string.IsNullOrEmpty(opts.CredentialFilePath)
                    && File.Exists(opts.CredentialFilePath))
                {
                    FirebaseApp.Create(new AppOptions
                    {
                        Credential = GoogleCredential.FromFile(opts.CredentialFilePath),
                        ProjectId = opts.ProjectId,
                    });
                }
                _initialized = true;
            }
        }
    }

    public async Task<PushResult> SendAsync(
        string fcmToken, string title, string body, IReadOnlyDictionary<string, string>? data, CancellationToken ct = default)
    {
        var message = new Message
        {
            Token = fcmToken,
            Notification = new FirebaseAdmin.Messaging.Notification { Title = title, Body = body },
            Data = data is null ? null : new Dictionary<string, string>(data),
        };

        for (var attempt = 1; attempt <= MaxRetries; attempt++)
        {
            try
            {
                var messageId = await FirebaseMessaging.DefaultInstance.SendAsync(message, ct);
                return new PushResult(true, messageId, null, false);
            }
            catch (FirebaseMessagingException ex)
            {
                var isInvalidToken = ex.MessagingErrorCode is MessagingErrorCode.Unregistered or MessagingErrorCode.InvalidArgument;
                var isTransient = ex.MessagingErrorCode is MessagingErrorCode.Internal or MessagingErrorCode.Unavailable;

                if (isInvalidToken)
                    return new PushResult(false, null, ex.MessagingErrorCode?.ToString() ?? "UNKNOWN", true);

                if (isTransient && attempt < MaxRetries)
                {
                    await Task.Delay(TimeSpan.FromMilliseconds(200 * attempt), ct);
                    continue;
                }

                return new PushResult(false, null, ex.MessagingErrorCode?.ToString() ?? "UNKNOWN", false);
            }
        }

        return new PushResult(false, null, "RETRY_EXHAUSTED", false);
    }

    // FCM multicast is capped at 500 tokens per call; chunk accordingly.
    public async Task<IReadOnlyList<PushResult>> SendBatchAsync(
        IReadOnlyList<string> fcmTokens, string title, string body,
        IReadOnlyDictionary<string, string>? data, CancellationToken ct = default)
    {
        if (fcmTokens.Count == 0) return [];

        var results = new PushResult[fcmTokens.Count];
        const int chunkSize = 500;

        for (var offset = 0; offset < fcmTokens.Count; offset += chunkSize)
        {
            var chunk = fcmTokens.Skip(offset).Take(chunkSize).ToList();
            var multicast = new MulticastMessage
            {
                Tokens = chunk,
                Notification = new FirebaseAdmin.Messaging.Notification { Title = title, Body = body },
                Data = data is null ? null : new Dictionary<string, string>(data),
            };

            BatchResponse batch;
            try
            {
                batch = await FirebaseMessaging.DefaultInstance.SendEachForMulticastAsync(multicast, ct);
            }
            catch (FirebaseMessagingException ex)
            {
                // Whole-batch failure — mark every token in this chunk as failed (non-transient).
                var code = ex.MessagingErrorCode?.ToString() ?? "BATCH_ERROR";
                for (var i = 0; i < chunk.Count; i++)
                    results[offset + i] = new PushResult(false, null, code, false);
                continue;
            }

            for (var i = 0; i < batch.Responses.Count; i++)
            {
                var resp = batch.Responses[i];
                if (resp.IsSuccess)
                {
                    results[offset + i] = new PushResult(true, resp.MessageId, null, false);
                }
                else
                {
                    var errCode = resp.Exception?.MessagingErrorCode;
                    var isInvalid = errCode is MessagingErrorCode.Unregistered or MessagingErrorCode.InvalidArgument;
                    results[offset + i] = new PushResult(false, null, errCode?.ToString() ?? "UNKNOWN", isInvalid);
                }
            }
        }

        return results;
    }
}
