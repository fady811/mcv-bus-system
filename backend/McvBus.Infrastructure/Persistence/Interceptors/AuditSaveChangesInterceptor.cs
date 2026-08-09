using System.Text.Json;
using McvBus.Domain.Entities;
using McvBus.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace McvBus.Infrastructure.Persistence.Interceptors;

public class AuditSaveChangesInterceptor : SaveChangesInterceptor
{
    private static readonly HashSet<string> AuditedTypes = new()
    {
        nameof(User), nameof(Permission), nameof(Route), nameof(Stop),
        nameof(Bus), nameof(Trip), nameof(SystemSettings)
    };

    private readonly IAuditContext _audit;

    public AuditSaveChangesInterceptor(IAuditContext audit) => _audit = audit;

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken ct = default)
    {
        if (eventData.Context is null) return base.SavingChangesAsync(eventData, result, ct);
        AddAuditEntries(eventData.Context);
        return base.SavingChangesAsync(eventData, result, ct);
    }

    private void AddAuditEntries(DbContext context)
    {
        var entries = context.ChangeTracker.Entries()
            .Where(e => AuditedTypes.Contains(e.Metadata.ClrType.Name)
                        && e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        if (entries.Count == 0) return;

        int? userId = _audit.ActingUserId;
        string? ip = _audit.IpAddress;

        foreach (var entry in entries)
        {
            string action = entry.State switch
            {
                EntityState.Added    => "Create",
                EntityState.Modified => "Update",
                EntityState.Deleted  => "Delete",
                _                   => "Unknown"
            };

            string? oldValues = null;
            string? newValues = null;

            if (entry.State == EntityState.Modified)
            {
                var old = entry.Properties
                    .Where(p => p.IsModified)
                    .ToDictionary(p => p.Metadata.Name, p => p.OriginalValue);
                var @new = entry.Properties
                    .Where(p => p.IsModified)
                    .ToDictionary(p => p.Metadata.Name, p => p.CurrentValue);
                oldValues = JsonSerializer.Serialize(old);
                newValues = JsonSerializer.Serialize(@new);
            }
            else if (entry.State == EntityState.Added)
            {
                var @new = entry.Properties
                    .ToDictionary(p => p.Metadata.Name, p => p.CurrentValue);
                newValues = JsonSerializer.Serialize(@new);
            }
            else // Deleted
            {
                var old = entry.Properties
                    .ToDictionary(p => p.Metadata.Name, p => p.OriginalValue);
                oldValues = JsonSerializer.Serialize(old);
            }

            string entityId = entry.Properties
                .FirstOrDefault(p => p.Metadata.IsPrimaryKey())
                ?.CurrentValue?.ToString() ?? "?";

            context.Set<AuditLog>().Add(new AuditLog
            {
                UserId    = userId,
                Action    = action,
                Entity    = entry.Metadata.ClrType.Name,
                EntityId  = entityId,
                OldValues = oldValues,
                NewValues = newValues,
                IpAddress = ip,
                CreatedAt = DateTime.UtcNow,
            });
        }
    }
}
