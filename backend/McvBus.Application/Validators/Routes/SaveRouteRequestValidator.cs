using FluentValidation;
using McvBus.Application.DTOs.Routes;

namespace McvBus.Application.Validators.Routes;

public class SaveRouteRequestValidator : AbstractValidator<SaveRouteRequest>
{
    public SaveRouteRequestValidator()
    {
        RuleFor(x => x.RouteName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Direction).Must(d => d == 1 || d == 2)
            .WithMessage("Direction must be 1 (Outbound) or 2 (Return).");
        RuleFor(x => x.Stops)
            .NotNull()
            .Must(s => s.Count >= 2).WithMessage("A route must have at least 2 stops.")
            .Must(HaveContiguousOrderStartingAt1).WithMessage("StopOrder must be a contiguous sequence starting at 1.")
            .Must(HaveNoDuplicateStopIds).WithMessage("Each stop may appear at most once per route.")
            .Must(HaveMonotonicScheduledTimes).WithMessage("ScheduledTime must increase monotonically along the stop order.");
    }

    private static bool HaveContiguousOrderStartingAt1(IReadOnlyList<RouteStopItem> stops)
    {
        var orders = stops.Select(s => s.StopOrder).OrderBy(o => o).ToList();
        for (var i = 0; i < orders.Count; i++)
            if (orders[i] != i + 1) return false;
        return true;
    }

    private static bool HaveNoDuplicateStopIds(IReadOnlyList<RouteStopItem> stops) =>
        stops.Select(s => s.StopId).Distinct().Count() == stops.Count;

    private static bool HaveMonotonicScheduledTimes(IReadOnlyList<RouteStopItem> stops)
    {
        var ordered = stops.OrderBy(s => s.StopOrder).ToList();
        for (var i = 1; i < ordered.Count; i++)
        {
            if (!TimeSpan.TryParse(ordered[i].ScheduledTime, out var cur)) return false;
            if (!TimeSpan.TryParse(ordered[i - 1].ScheduledTime, out var prev)) return false;
            if (cur <= prev) return false;
        }
        return true;
    }
}
