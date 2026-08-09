using McvBus.Domain.Entities;
using McvBus.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RequestConfiguration : IEntityTypeConfiguration<Request>
{
    public void Configure(EntityTypeBuilder<Request> builder)
    {
        builder.ToTable("Requests");
        builder.HasKey(r => r.RequestId);

        builder.Property(r => r.RequestType).HasConversion<byte>();
        builder.Property(r => r.TargetDate).HasColumnType("date");
        builder.Property(r => r.Reason).HasMaxLength(500);
        builder.Property(r => r.Status)
            .HasConversion<byte>()
            .HasDefaultValue(RequestStatus.Pending);
        builder.Property(r => r.AdminNote).HasMaxLength(500);
        builder.Property(r => r.ReviewedAt).HasColumnType("datetime2");
        builder.Property(r => r.CreatedAt)
            .HasColumnType("datetime2")
            .HasDefaultValueSql("SYSUTCDATETIME()");
        builder.Property(r => r.RowVersion)
            .IsRowVersion()
            .HasColumnName("RowVersion");

        // Ownership: request belongs to a user; cascade so user deletion removes requests.
        builder.HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_Requests_User");

        // Two cascade paths into Users is rejected by SQL Server, so reviewer is NoAction.
        builder.HasOne(r => r.Reviewer)
            .WithMany()
            .HasForeignKey(r => r.ReviewedBy)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_Requests_Reviewer");

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_Requests_Type",   "RequestType IN (1,2,3,4)");
            t.HasCheckConstraint("CHK_Requests_Status", "Status IN (0,1,2,3)");
            t.HasCheckConstraint("CHK_Requests_ReviewPaired",
                "(Status = 0 AND ReviewedBy IS NULL AND ReviewedAt IS NULL) OR " +
                "(Status = 3) OR " +
                "(Status IN (1,2) AND ReviewedBy IS NOT NULL AND ReviewedAt IS NOT NULL)");
            t.HasCheckConstraint("CHK_Requests_RejectionNote",
                "Status <> 2 OR AdminNote IS NOT NULL");
        });

        // Fast pending-queue sweep; working set stays small as most requests are resolved.
        builder.HasIndex(r => new { r.Status, r.CreatedAt })
            .HasDatabaseName("IX_Requests_Pending")
            .HasFilter("Status = 0");

        builder.HasIndex(r => new { r.UserId, r.TargetDate })
            .HasDatabaseName("IX_Requests_User_Date")
            .IsDescending(false, true);

        // One-to-one subtypes: EF loads them as optional owned shapes.
        builder.HasOne(r => r.RouteChange)
            .WithOne(rc => rc.Request)
            .HasForeignKey<RouteChangeRequest>(rc => rc.RequestId);

        builder.HasOne(r => r.Absence)
            .WithOne(a => a.Request)
            .HasForeignKey<AbsenceRequest>(a => a.RequestId);

        builder.HasOne(r => r.LateArrival)
            .WithOne(la => la.Request)
            .HasForeignKey<LateArrivalRequest>(la => la.RequestId);

        builder.HasOne(r => r.StopChange)
            .WithOne(sc => sc.Request)
            .HasForeignKey<StopChangeRequest>(sc => sc.RequestId);
    }
}
