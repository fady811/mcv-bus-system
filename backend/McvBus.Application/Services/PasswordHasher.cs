using McvBus.Application.Interfaces;
using Microsoft.AspNetCore.Identity;

namespace McvBus.Application.Services;

public class PasswordHasher : IPasswordHasher
{
    private readonly PasswordHasher<object> _inner = new();

    public string Hash(string password) =>
        _inner.HashPassword(null!, password);

    public bool Verify(string password, string hash)
    {
        var result = _inner.VerifyHashedPassword(null!, hash, password);
        return result is PasswordVerificationResult.Success
                      or PasswordVerificationResult.SuccessRehashNeeded;
    }
}
