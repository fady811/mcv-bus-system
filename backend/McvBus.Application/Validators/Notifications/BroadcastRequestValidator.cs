using FluentValidation;
using McvBus.Application.DTOs.Notifications;

namespace McvBus.Application.Validators.Notifications;

public class BroadcastRequestValidator : AbstractValidator<BroadcastRequest>
{
    private static readonly string[] ValidTargetTypes = ["Route", "Trip", "Role", "AllUsers"];

    public BroadcastRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Body).NotEmpty().MaximumLength(500);
        RuleFor(x => x.TargetType)
            .NotEmpty()
            .Must(t => ValidTargetTypes.Contains(t))
            .WithMessage($"TargetType must be one of: {string.Join(", ", ValidTargetTypes)}.");
        RuleFor(x => x.TargetId)
            .NotNull()
            .When(x => x.TargetType is "Route" or "Trip" or "Role")
            .WithMessage("TargetId is required for Route, Trip, and Role targets.");
    }
}
