using FluentValidation;
using McvBus.Application.DTOs.Users;

namespace McvBus.Application.Validators.Users;

public class UpdateUserRoutesRequestValidator : AbstractValidator<UpdateUserRoutesRequest>
{
    public UpdateUserRoutesRequestValidator()
    {
        RuleFor(x => x.Assignments).NotNull();
        RuleForEach(x => x.Assignments).ChildRules(a =>
        {
            a.RuleFor(x => x.RouteId).GreaterThan(0);
            a.RuleFor(x => x.StopId).GreaterThan(0);
        });
    }
}
