using McvBus.Application.Common;

namespace McvBus.Tests.Unit;

public class DouglasPeuckerTests
{
    private sealed record Point(double X, double Y) : DouglasPeucker.IPoint2D;

    [Fact]
    public void StraightLine_ReducesToEndpoints()
    {
        var points = Enumerable.Range(0, 10)
            .Select(i => new Point(i, 0))
            .ToList();

        var result = DouglasPeucker.Simplify(points, epsilon: 0.1);

        Assert.Equal(2, result.Count);
        Assert.Equal(points[0], result[0]);
        Assert.Equal(points[^1], result[^1]);
    }

    [Fact]
    public void SharpTurn_KeepsTurningPoint()
    {
        var points = new List<Point>
        {
            new(0, 0), new(1, 0), new(2, 0), new(2, 1), new(2, 2), new(2, 3),
        };

        var result = DouglasPeucker.Simplify(points, epsilon: 0.1);

        Assert.Contains(new Point(2, 0), result);
        Assert.Equal(points[0], result[0]);
        Assert.Equal(points[^1], result[^1]);
    }

    [Fact]
    public void FewerThanThreePoints_ReturnsUnchanged()
    {
        var points = new List<Point> { new(0, 0), new(1, 1) };
        var result = DouglasPeucker.Simplify(points, epsilon: 0.1);
        Assert.Equal(2, result.Count);
    }

    [Fact]
    public void HighEpsilon_CollapsesToEndpointsEvenWithNoise()
    {
        var points = new List<Point>
        {
            new(0, 0), new(1, 0.01), new(2, -0.01), new(3, 0.02), new(4, 0),
        };

        var result = DouglasPeucker.Simplify(points, epsilon: 1.0);

        Assert.Equal(2, result.Count);
    }
}
