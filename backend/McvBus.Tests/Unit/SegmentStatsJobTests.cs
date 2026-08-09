using McvBus.Application.Jobs;
using Xunit;

namespace McvBus.Tests.Unit;

public class SegmentStatsJobTests
{
    [Fact]
    public void TwoTrips_ProduceCorrectRunningAverage()
    {
        // First sample — no prior data, avg = sample1
        decimal avg0 = 0m;
        decimal sample1 = 10m;
        decimal avg1 = SegmentStatsAggregationJob.ComputeRunningAverage(avg0, 0, sample1);
        Assert.Equal(10m, avg1);

        // Second sample — running avg of 10 and 20 should be 15
        decimal sample2 = 20m;
        decimal avg2 = SegmentStatsAggregationJob.ComputeRunningAverage(avg1, 1, sample2);
        Assert.Equal(15m, avg2);
    }

    [Fact]
    public void ThreeSamples_ProduceCorrectRunningAverage()
    {
        // 10, 20, 30 → avg = 20
        decimal avg = 0m;
        avg = SegmentStatsAggregationJob.ComputeRunningAverage(avg, 0, 10m);
        avg = SegmentStatsAggregationJob.ComputeRunningAverage(avg, 1, 20m);
        avg = SegmentStatsAggregationJob.ComputeRunningAverage(avg, 2, 30m);
        Assert.Equal(20m, avg);
    }
}
