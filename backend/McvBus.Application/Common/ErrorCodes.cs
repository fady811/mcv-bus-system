namespace McvBus.Application.Common;

public static class ErrorCodes
{
    public const string NotFound = "NOT_FOUND";
    public const string Conflict = "CONFLICT";
    public const string Forbidden = "FORBIDDEN";
    public const string Unauthorized = "UNAUTHORIZED";
    public const string ValidationFailed = "VALIDATION_FAILED";
    public const string InternalError = "INTERNAL_ERROR";

    public const string AccountDeactivated = "ACCOUNT_DEACTIVATED";
    public const string InvalidCredentials = "INVALID_CREDENTIALS";
    public const string TokenExpired = "TOKEN_EXPIRED";
    public const string TokenReused = "TOKEN_REUSED";

    public const string ResourceDoubleBooked = "RESOURCE_DOUBLE_BOOKED";
    public const string TripAlreadyStarted = "TRIP_ALREADY_STARTED";
    public const string TripNotScheduled = "TRIP_NOT_SCHEDULED";
    public const string TripNotInProgress = "TRIP_NOT_IN_PROGRESS";

    public const string TripAlreadyEnded = "TRIP_ALREADY_ENDED";
    public const string TripStale = "TRIP_STALE";
    public const string BusUnavailable = "BUS_UNAVAILABLE";
    public const string StopInUse = "STOP_IN_USE";

    public const string DuplicateRequest = "DUPLICATE_REQUEST";
    public const string AlreadyRated = "ALREADY_RATED";
    public const string AlreadyResolved = "ALREADY_RESOLVED";
    public const string AlreadyReviewed = "ALREADY_REVIEWED";

    public const string ConcurrencyConflict = "CONCURRENCY_CONFLICT";
    public const string RowVersionMismatch = "ROW_VERSION_MISMATCH";

    public const string BatchTooLarge = "BATCH_TOO_LARGE";
}
