namespace McvBus.Application.Common;

public static class DouglasPeucker
{
    public interface IPoint2D
    {
        double X { get; }
        double Y { get; }
    }

    public static IReadOnlyList<T> Simplify<T>(IReadOnlyList<T> points, double epsilon) where T : IPoint2D
    {
        if (points.Count < 3) return points;

        var keep = new bool[points.Count];
        keep[0] = true;
        keep[^1] = true;
        SimplifyRecursive(points, 0, points.Count - 1, epsilon, keep);

        var result = new List<T>();
        for (var i = 0; i < points.Count; i++)
            if (keep[i]) result.Add(points[i]);
        return result;
    }

    private static void SimplifyRecursive<T>(IReadOnlyList<T> points, int first, int last, double epsilon, bool[] keep)
        where T : IPoint2D
    {
        if (last <= first + 1) return;

        var maxDistance = 0.0;
        var maxIndex = -1;

        for (var i = first + 1; i < last; i++)
        {
            var distance = PerpendicularDistance(points[i], points[first], points[last]);
            if (distance > maxDistance)
            {
                maxDistance = distance;
                maxIndex = i;
            }
        }

        if (maxDistance > epsilon && maxIndex != -1)
        {
            keep[maxIndex] = true;
            SimplifyRecursive(points, first, maxIndex, epsilon, keep);
            SimplifyRecursive(points, maxIndex, last, epsilon, keep);
        }
    }

    private static double PerpendicularDistance(IPoint2D point, IPoint2D lineStart, IPoint2D lineEnd)
    {
        var dx = lineEnd.X - lineStart.X;
        var dy = lineEnd.Y - lineStart.Y;

        if (dx == 0 && dy == 0)
            return Math.Sqrt(Math.Pow(point.X - lineStart.X, 2) + Math.Pow(point.Y - lineStart.Y, 2));

        var t = ((point.X - lineStart.X) * dx + (point.Y - lineStart.Y) * dy) / (dx * dx + dy * dy);
        var projX = lineStart.X + t * dx;
        var projY = lineStart.Y + t * dy;

        return Math.Sqrt(Math.Pow(point.X - projX, 2) + Math.Pow(point.Y - projY, 2));
    }
}
