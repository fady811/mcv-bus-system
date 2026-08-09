using FluentValidation;
using McvBus.Application.DTOs.Trips;

namespace McvBus.Application.Validators.Trips;

public class CreateTripRequestValidator : AbstractValidator<CreateTripRequest>
{
    public CreateTripRequestValidator()
    {
        RuleFor(x => x.RouteId).GreaterThan(0);
        RuleFor(x => x.BusId).GreaterThan(0);
        RuleFor(x => x.DriverId).GreaterThan(0);
        RuleFor(x => x.ScheduledStart)
            .Must(s => s > DateTime.UtcNow)
            .WithMessage("Scheduled start must not be in the past.");
    }
}

public class UpdateTripRequestValidator : AbstractValidator<UpdateTripRequest>
{
    public UpdateTripRequestValidator()
    {
        RuleFor(x => x.RouteId).GreaterThan(0);
        RuleFor(x => x.BusId).GreaterThan(0);
        RuleFor(x => x.DriverId).GreaterThan(0);
        RuleFor(x => x.ScheduledStart)
            .Must(s => s > DateTime.UtcNow)
            .WithMessage("Scheduled start must not be in the past.");
    }
}

public class BulkCreateTripRequestValidator : AbstractValidator<BulkCreateTripRequest>
{
    public BulkCreateTripRequestValidator()
    {
        RuleFor(x => x.RouteId).GreaterThan(0);
        RuleFor(x => x.BusId).GreaterThan(0);
        RuleFor(x => x.DriverId).GreaterThan(0);
        RuleFor(x => x.StartDate).LessThanOrEqualTo(x => x.EndDate)
            .WithMessage("StartDate must be before or equal to EndDate.");
        RuleFor(x => x.DaysOfWeek)
            .NotEmpty()
            .Must(d => d.All(v => v >= 0 && v <= 6))
            .WithMessage("DaysOfWeek values must be between 0 (Sunday) and 6 (Saturday).");
        RuleFor(x => x.DepartureTime)
            .NotEmpty()
            .Must(t => TimeSpan.TryParse(t, out _))
            .WithMessage("DepartureTime must be a valid time (HH:mm).");
    }
}

public class StartTripRequestValidator : AbstractValidator<StartTripRequest>
{
    public StartTripRequestValidator()
    {
        RuleFor(x => x.Latitude).InclusiveBetween(-90, 90);
        RuleFor(x => x.Longitude).InclusiveBetween(-180, 180);
        RuleFor(x => x.StartedAt).NotEmpty();
    }
}

public class EndTripRequestValidator : AbstractValidator<EndTripRequest>
{
    public EndTripRequestValidator()
    {
        RuleFor(x => x.Latitude).InclusiveBetween(-90, 90);
        RuleFor(x => x.Longitude).InclusiveBetween(-180, 180);
        RuleFor(x => x.EndedAt).NotEmpty();
    }
}

public class ReplaceTripRequestValidator : AbstractValidator<ReplaceTripRequest>
{
    public ReplaceTripRequestValidator()
    {
        RuleFor(x => x.BusId).GreaterThan(0);
        RuleFor(x => x.DriverId).GreaterThan(0);
        RuleFor(x => x.Reason).NotEmpty().MaximumLength(500);
    }
}

public class ForceEndTripRequestValidator : AbstractValidator<ForceEndTripRequest>
{
    public ForceEndTripRequestValidator()
    {
        RuleFor(x => x.Reason).NotEmpty().MaximumLength(500);
        RuleFor(x => x.ActualEnd).NotEmpty();
    }
}
