using FluentValidation;
using McvBus.Application.DTOs.Permissions;
using McvBus.Domain.Constants;

namespace McvBus.Application.Validators.Permissions;

public class UpdateUserPermissionsRequestValidator : AbstractValidator<UpdateUserPermissionsRequest>
{
    public UpdateUserPermissionsRequestValidator()
    {
        RuleFor(x => x.PermissionKeys).NotNull();
        RuleForEach(x => x.PermissionKeys)
            .Must(k => PermissionKeys.All.Contains(k))
            .WithMessage(k => $"'{k}' is not a valid permission key.");
    }
}
