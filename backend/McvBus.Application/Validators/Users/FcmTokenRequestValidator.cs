using FluentValidation;
using McvBus.Application.DTOs.Users;

namespace McvBus.Application.Validators.Users;

public class FcmTokenRequestValidator : AbstractValidator<FcmTokenRequest>
{
    public FcmTokenRequestValidator()
    {
        RuleFor(x => x.FcmToken).NotEmpty();
    }
}
