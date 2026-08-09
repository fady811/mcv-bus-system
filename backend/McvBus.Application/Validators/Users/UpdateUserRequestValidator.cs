using FluentValidation;
using McvBus.Application.DTOs.Users;
using McvBus.Domain.Constants;

namespace McvBus.Application.Validators.Users;

public class UpdateUserRequestValidator : AbstractValidator<UpdateUserRequest>
{
    public UpdateUserRequestValidator()
    {
        RuleFor(x => x.FullName)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.PhoneNumber)
            .Matches(@"^\+[1-9]\d{6,14}$")
            .When(x => x.PhoneNumber is not null)
            .WithMessage("Phone number must be in E.164 format (e.g. +201001234567).");

        RuleFor(x => x.RoleName)
            .NotEmpty()
            .Must(r => RoleName.All.Contains(r))
            .WithMessage($"RoleName must be one of: {string.Join(", ", RoleName.All)}.");
    }
}
