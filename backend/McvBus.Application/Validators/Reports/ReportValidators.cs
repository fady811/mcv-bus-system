using FluentValidation;
using McvBus.Application.DTOs.Reports;

namespace McvBus.Application.Validators.Reports;

public class AttendanceReportQueryValidator : AbstractValidator<AttendanceReportQuery>
{
    public AttendanceReportQueryValidator()
    {
        RuleFor(x => x.GroupBy)
            .Must(v => v is "day" or "week" or "route")
            .WithMessage("groupBy must be 'day', 'week', or 'route'.");
    }
}

public class UpdateSettingsRequestValidator : AbstractValidator<UpdateSettingsRequest>
{
    public UpdateSettingsRequestValidator()
    {
        RuleFor(x => x.DelayAlertThresholdMinutes).GreaterThan(0).When(x => x.DelayAlertThresholdMinutes.HasValue);
        RuleFor(x => x.DefaultGeofenceRadius).GreaterThan(0).When(x => x.DefaultGeofenceRadius.HasValue);
        RuleFor(x => x.LocationIntervalSeconds).GreaterThan(0).When(x => x.LocationIntervalSeconds.HasValue);
        RuleFor(x => x.RatingWindowHours).GreaterThan(0).When(x => x.RatingWindowHours.HasValue);
        RuleFor(x => x.EtaCacheSeconds).GreaterThan(0).When(x => x.EtaCacheSeconds.HasValue);
    }
}
