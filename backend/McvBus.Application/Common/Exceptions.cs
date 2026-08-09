namespace McvBus.Application.Common;

public class NotFoundException : Exception
{
    public string Code { get; } = ErrorCodes.NotFound;
    public NotFoundException(string message) : base(message) { }
    public NotFoundException(string resource, object id) : base($"{resource} with id '{id}' was not found.") { }
}

public class ConflictException : Exception
{
    public string Code { get; }
    public ConflictException(string message, string code = ErrorCodes.Conflict) : base(message)
    {
        Code = code;
    }
}

public class ForbiddenException : Exception
{
    public string Code { get; } = ErrorCodes.Forbidden;
    public ForbiddenException(string message = "Access denied.") : base(message) { }
}

public class ValidationException : Exception
{
    public string Code { get; } = ErrorCodes.ValidationFailed;
    public IReadOnlyDictionary<string, string[]> Errors { get; }

    public ValidationException(IDictionary<string, string[]> errors)
        : base("One or more validation errors occurred.")
    {
        Errors = new Dictionary<string, string[]>(errors);
    }
}

public class UnauthorizedException : Exception
{
    public string Code { get; } = ErrorCodes.Unauthorized;
    public UnauthorizedException(string message = "Authentication required.") : base(message) { }
}

public class TooManyRequestsException : Exception
{
    public TooManyRequestsException(string message = "Too many requests. Please try again later.") : base(message) { }
}

public class ConcurrencyConflictException : Exception
{
    public string Code { get; } = ErrorCodes.ConcurrencyConflict;
    public int? LastModifiedBy { get; }
    public DateTime? LastModifiedAt { get; }
    public IReadOnlyList<ConflictField> Fields { get; }
    public string CurrentRowVersion { get; }

    public ConcurrencyConflictException(
        string message,
        string currentRowVersion,
        IReadOnlyList<ConflictField> fields,
        int? lastModifiedBy = null,
        DateTime? lastModifiedAt = null)
        : base(message)
    {
        CurrentRowVersion = currentRowVersion;
        Fields = fields;
        LastModifiedBy = lastModifiedBy;
        LastModifiedAt = lastModifiedAt;
    }
}

public record ConflictField(string Field, object? SubmittedValue, object? CurrentValue);
