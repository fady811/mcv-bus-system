namespace McvBus.Application.Interfaces;

public record JobRunRecord(string JobName, DateTime LastRunAt, bool Success, string? Error);

public interface IJobExecutionLog
{
    void Record(string jobName, bool success, string? error = null);
    IReadOnlyList<JobRunRecord> GetAll();
}
