using McvBus.Application.Services;

namespace McvBus.Tests.Unit;

public class PasswordHasherTests
{
    private readonly PasswordHasher _hasher = new();

    [Fact]
    public void Hash_ThenVerify_ReturnsTrue()
    {
        var hash = _hasher.Hash("MyStr0ngPass!");
        Assert.True(_hasher.Verify("MyStr0ngPass!", hash));
    }

    [Fact]
    public void Verify_WrongPassword_ReturnsFalse()
    {
        var hash = _hasher.Hash("MyStr0ngPass!");
        Assert.False(_hasher.Verify("WrongPassword1", hash));
    }
}
