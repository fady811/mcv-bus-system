using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class TripRatingConfiguration : IEntityTypeConfiguration<TripRating>
{
    public void Configure(EntityTypeBuilder<TripRating> builder)
    {
        builder.ToTable("TripRatings");
        builder.HasKey(r => r.RatingId);

        builder.Property(r => r.TripRatingValue).HasColumnName("TripRating");
        builder.Property(r => r.DriverRatingValue).HasColumnName("DriverRating");
        builder.Property(r => r.Comment).HasMaxLength(500);
        builder.Property(r => r.CreatedAt)
            .HasColumnType("datetime2")
            .HasDefaultValueSql("SYSUTCDATETIME()");

        // Ownership: rating belongs to its trip (Hard Rule 2).
        builder.HasOne(r => r.Trip)
            .WithMany()
            .HasForeignKey(r => r.TripId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("FK_TripRatings_Trip");

        // Reference: rating history must survive user deletion.
        builder.HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.NoAction)
            .HasConstraintName("FK_TripRatings_User");

        builder.HasIndex(r => new { r.TripId, r.UserId })
            .IsUnique()
            .HasDatabaseName("UQ_TripRatings");

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("CHK_TripRatings_Trip",   "TripRating BETWEEN 1 AND 5");
            t.HasCheckConstraint("CHK_TripRatings_Driver", "DriverRating BETWEEN 1 AND 5");
        });
    }
}
