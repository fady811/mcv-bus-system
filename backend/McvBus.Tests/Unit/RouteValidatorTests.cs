using FluentValidation.TestHelper;
using McvBus.Application.DTOs.Routes;
using McvBus.Application.Validators.Routes;

namespace McvBus.Tests.Unit;

public class RouteValidatorTests
{
    private readonly SaveRouteRequestValidator _validator = new();

    private static SaveRouteRequest ValidRequest(params (int stopId, int order, string time)[] stops) =>
        new("Test Route", 1, true,
            stops.Select(s => new RouteStopItem(s.stopId, s.order, s.time)).ToList());

    [Fact]
    public void MonotonicTimes_Valid()
    {
        var result = _validator.TestValidate(ValidRequest((1, 1, "07:00"), (2, 2, "07:15"), (3, 3, "07:30")));
        result.ShouldNotHaveValidationErrorFor(x => x.Stops);
    }

    [Fact]
    public void NonMonotonicTimes_Invalid()
    {
        var result = _validator.TestValidate(ValidRequest((1, 1, "07:00"), (2, 2, "07:30"), (3, 3, "07:15")));
        result.ShouldHaveValidationErrorFor(x => x.Stops)
            .WithErrorMessage("ScheduledTime must increase monotonically along the stop order.");
    }

    [Fact]
    public void EqualTimes_Invalid()
    {
        var result = _validator.TestValidate(ValidRequest((1, 1, "07:00"), (2, 2, "07:00")));
        result.ShouldHaveValidationErrorFor(x => x.Stops)
            .WithErrorMessage("ScheduledTime must increase monotonically along the stop order.");
    }

    [Fact]
    public void FewerThanTwoStops_Invalid()
    {
        var result = _validator.TestValidate(ValidRequest((1, 1, "07:00")));
        result.ShouldHaveValidationErrorFor(x => x.Stops)
            .WithErrorMessage("A route must have at least 2 stops.");
    }

    [Fact]
    public void DuplicateStopIds_Invalid()
    {
        var request = new SaveRouteRequest("Test", 1, true, new List<RouteStopItem>
        {
            new(1, 1, "07:00"),
            new(1, 2, "07:15"),
        });
        var result = _validator.TestValidate(request);
        result.ShouldHaveValidationErrorFor(x => x.Stops)
            .WithErrorMessage("Each stop may appear at most once per route.");
    }

    [Fact]
    public void NonContiguousOrder_Invalid()
    {
        var result = _validator.TestValidate(ValidRequest((1, 1, "07:00"), (2, 3, "07:15")));
        result.ShouldHaveValidationErrorFor(x => x.Stops)
            .WithErrorMessage("StopOrder must be a contiguous sequence starting at 1.");
    }

    [Fact]
    public void InvalidDirection_Invalid()
    {
        var result = _validator.TestValidate(new SaveRouteRequest("Test", 3, true,
            new List<RouteStopItem> { new(1, 1, "07:00"), new(2, 2, "07:15") }));
        result.ShouldHaveValidationErrorFor(x => x.Direction);
    }
}
