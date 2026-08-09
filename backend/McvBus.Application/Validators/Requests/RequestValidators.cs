using FluentValidation;
using McvBus.Application.DTOs.Requests;
using McvBus.Domain.Enums;

namespace McvBus.Application.Validators.Requests;

public class SubmitRequestValidator : AbstractValidator<SubmitRequestRequest>
{
    public SubmitRequestValidator()
    {
        RuleFor(x => x.RequestType)
            .IsInEnum()
            .WithMessage("requestType must be 1 (RouteChange), 2 (Absence), 3 (LateArrival), or 4 (TemporaryStopChange).");

        RuleFor(x => x.TargetDate)
            .NotEmpty();

        // RouteChange
        When(x => x.RequestType == RequestType.RouteChange, () =>
        {
            RuleFor(x => x.RequestedRouteId).NotNull().WithMessage("requestedRouteId is required for RouteChange.");
            RuleFor(x => x.RequestedStopId).NotNull().WithMessage("requestedStopId is required for RouteChange.");
        });

        // LateArrival
        When(x => x.RequestType == RequestType.LateArrival, () =>
        {
            RuleFor(x => x.ExpectedArrivalTime).NotNull().WithMessage("expectedArrivalTime is required for LateArrival.");
        });

        // TemporaryStopChange
        When(x => x.RequestType == RequestType.TemporaryStopChange, () =>
        {
            RuleFor(x => x)
                .Must(x => x.TargetStopId.HasValue || x.RequestedStopId.HasValue)
                .WithMessage("targetStopId is required for TemporaryStopChange.");
        });

        RuleFor(x => x.Reason).MaximumLength(500);
    }
}

public class ReviewRequestValidator : AbstractValidator<ReviewRequestRequest>
{
    public ReviewRequestValidator()
    {
        RuleFor(x => x.AdminNote).MaximumLength(500);
    }
}

public class BulkReviewRequestValidator : AbstractValidator<BulkReviewRequest>
{
    private static readonly string[] ValidDecisions = ["approve", "reject"];

    public BulkReviewRequestValidator()
    {
        RuleFor(x => x.RequestIds)
            .NotEmpty()
            .Must(ids => ids.Count <= 100)
            .WithMessage("At most 100 request IDs per bulk review.");

        RuleFor(x => x.Decision)
            .NotEmpty()
            .Must(d => ValidDecisions.Contains(d, StringComparer.OrdinalIgnoreCase))
            .WithMessage("decision must be 'approve' or 'reject'.");

        RuleFor(x => x.AdminNote).MaximumLength(500);
    }
}
