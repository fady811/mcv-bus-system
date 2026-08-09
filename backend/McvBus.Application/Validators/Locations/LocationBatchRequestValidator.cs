using FluentValidation;
using McvBus.Application.DTOs.Locations;

namespace McvBus.Application.Validators.Locations;

public class LocationBatchRequestValidator : AbstractValidator<LocationBatchRequest>
{
    public const int MaxBatchSize = 500;

    public LocationBatchRequestValidator()
    {
        RuleFor(x => x.Points)
            .NotNull()
            .Must(p => p.Count > 0).WithMessage("At least one point is required.")
            .Must(p => p.Count <= MaxBatchSize).WithMessage($"A batch may contain at most {MaxBatchSize} points.");

        RuleForEach(x => x.Points).SetValidator(new LocationPointRequestValidator());
    }
}

public class LocationPointRequestValidator : AbstractValidator<LocationPointRequest>
{
    public LocationPointRequestValidator()
    {
        RuleFor(x => x.ClientPointId).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Latitude).InclusiveBetween(-90, 90);
        RuleFor(x => x.Longitude).InclusiveBetween(-180, 180);
        RuleFor(x => x.Speed).InclusiveBetween(0, 200).When(x => x.Speed.HasValue);
        RuleFor(x => x.Heading).InclusiveBetween(0, 360).When(x => x.Heading.HasValue);
        RuleFor(x => x.BatteryLevel).InclusiveBetween((byte)0, (byte)100).When(x => x.BatteryLevel.HasValue);
        RuleFor(x => x.RecordedAt).NotEmpty();
    }
}
