using FluentValidation;
using McvBus.Application.DTOs.Incidents;
using McvBus.Domain.Enums;

namespace McvBus.Application.Validators.Incidents;

public class ReportIncidentRequestValidator : AbstractValidator<ReportIncidentRequest>
{
    public ReportIncidentRequestValidator()
    {
        RuleFor(x => x.IncidentType).IsInEnum();
        RuleFor(x => x.Severity).InclusiveBetween((byte)1, (byte)5)
            .WithMessage("severity must be between 1 (Low) and 5 (Critical).");
        RuleFor(x => x.Description).MaximumLength(1000);
        RuleFor(x => x.Latitude)
            .InclusiveBetween(-90m, 90m)
            .When(x => x.Latitude.HasValue);
        RuleFor(x => x.Longitude)
            .InclusiveBetween(-180m, 180m)
            .When(x => x.Longitude.HasValue);
    }
}

public class ResolveIncidentRequestValidator : AbstractValidator<ResolveIncidentRequest>
{
    public ResolveIncidentRequestValidator()
    {
        RuleFor(x => x.ResolutionNotes).NotEmpty().MaximumLength(1000);
    }
}
