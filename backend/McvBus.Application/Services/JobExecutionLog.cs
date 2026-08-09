using McvBus.Application.Interfaces;

namespace McvBus.Application.Services;

public class JobExecutionLog : IJobExecutionLog
{
    private readonly Dictionary<string, JobRunRecord> _records = new();
    private readonly object _lock = new();

    public void Record(string jobName, bool success, string? error = null)
    {
        lock (_lock)
            _records[jobName] = new JobRunRecord(jobName, DateTime.UtcNow, success, error);
    }

    public IReadOnlyList<JobRunRecord> GetAll()
    {
        lock (_lock)
            return _records.Values.ToList();
    }
}
