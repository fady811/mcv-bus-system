using FluentValidation;
using McvBus.Application.DTOs.Buses;
using McvBus.Domain.Enums;

namespace McvBus.Application.Validators.Buses;

public class SaveBusRequestValidator : AbstractValidator<SaveBusRequest>
{
    public SaveBusRequestValidator()
    {
        RuleFor(x => x.PlateNumber).NotEmpty().MaximumLength(20);
        RuleFor(x => x.Capacity).InclusiveBetween(1, 120);
        RuleFor(x => x.Status).IsInEnum();
    }
}
