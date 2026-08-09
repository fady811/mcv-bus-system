using FluentValidation;
using McvBus.Application.DTOs.Stops;

namespace McvBus.Application.Validators.Stops;

public class SaveStopRequestValidator : AbstractValidator<SaveStopRequest>
{
    public SaveStopRequestValidator()
    {
        RuleFor(x => x.StopName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Latitude).InclusiveBetween(-90m, 90m);
        RuleFor(x => x.Longitude).InclusiveBetween(-180m, 180m);
        RuleFor(x => x.GeofenceRadius).InclusiveBetween(100, 2000);
    }
}
