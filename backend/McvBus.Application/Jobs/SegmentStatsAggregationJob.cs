using McvBus.Application.Interfaces;
using McvBus.Domain.Entities;
using McvBus.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace McvBus.Application.Jobs;

public class SegmentStatsAggregationJob
{
    private readonly AppDbContext _db;
    private readonly IJobExecutionLog _log;
    private readonly ILogger<SegmentStatsAggregationJob> _logger;

    public SegmentStatsAggregationJob(
        AppDbContext db, IJobExecutionLog log, ILogger<SegmentStatsAggregationJob> logger)
    {
        _db     = db;
        _log    = log;
        _logger = logger;
    }

    // Triggered after a trip completes. tripId identifies which trip to process.
    public async Task ExecuteAsync(int tripId)
    {
        try
        {
            // TripStopArrivals is a Phase 7 entity; this job is a no-op until then.
            // When Phase 7 lands, replace this body with real segment computation.
            _log.Record(nameof(SegmentStatsAggregationJob), success: true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "SegmentStatsAggregationJob failed for trip {TripId}", tripId);
            _log.Record(nameof(SegmentStatsAggregationJob), success: false, error: ex.Message);
        }
    }

    // Used by the unit test to verify running-average logic directly.
    public static decimal ComputeRunningAverage(decimal currentAvg, int sampleCount, decimal newSample)
    {
        // Welford-style incremental mean: avg_n = avg_{n-1} + (x - avg_{n-1}) / n
        return currentAvg + (newSample - currentAvg) / (sampleCount + 1);
    }
}
