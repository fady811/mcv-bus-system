using FluentValidation;
using McvBus.Application.DTOs.Ratings;

namespace McvBus.Application.Validators.Ratings;

public class SubmitRatingRequestValidator : AbstractValidator<SubmitRatingRequest>
{
    public SubmitRatingRequestValidator()
    {
        RuleFor(x => x.TripRating).InclusiveBetween((byte)1, (byte)5);
        RuleFor(x => x.DriverRating).InclusiveBetween((byte)1, (byte)5);
        RuleFor(x => x.Comment).MaximumLength(500);
    }
}

public class UpdateAttendanceRequestValidator : AbstractValidator<UpdateAttendanceRequest>
{
    public UpdateAttendanceRequestValidator()
    {
        RuleFor(x => x.Records).NotEmpty();
        RuleForEach(x => x.Records).ChildRules(r =>
        {
            r.RuleFor(x => x.UserId).GreaterThan(0);
            r.RuleFor(x => x.Status).IsInEnum();
        });
    }
}
