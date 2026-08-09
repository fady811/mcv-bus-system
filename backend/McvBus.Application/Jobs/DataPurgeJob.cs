using Dapper;
using McvBus.Application.Interfaces;
using McvBus.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace McvBus.Application.Jobs;

public class DataPurgeJob
{
    private readonly AppDbContext _db;
    private readonly IJobExecutionLog _log;
    private readonly ILogger<DataPurgeJob> _logger;

    public DataPurgeJob(AppDbContext db, IJobExecutionLog log, ILogger<DataPurgeJob> logger)
    {
        _db     = db;
        _log    = log;
        _logger = logger;
    }

    public async Task ExecuteAsync()
    {
        try
        {
            var cs = _db.Database.GetConnectionString()!;
            using var conn = new SqlConnection(cs);
            await conn.ExecuteAsync("sp_PurgeExpiredData",
                commandType: System.Data.CommandType.StoredProcedure,
                commandTimeout: 300);

            _log.Record(nameof(DataPurgeJob), success: true);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "DataPurgeJob failed");
            _log.Record(nameof(DataPurgeJob), success: false, error: ex.Message);
        }
    }
}
