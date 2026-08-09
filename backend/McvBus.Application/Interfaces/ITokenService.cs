using McvBus.Domain.Entities;

namespace McvBus.Application.Interfaces;

public interface ITokenService
{
    string GenerateAccessToken(User user, IEnumerable<string> permissions);
    string GenerateRefreshToken();
    string HashRefreshToken(string rawToken);
}
