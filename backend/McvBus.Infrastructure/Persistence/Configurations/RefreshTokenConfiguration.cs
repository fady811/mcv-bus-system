using McvBus.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace McvBus.Infrastructure.Persistence.Configurations;

public class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");
        builder.HasKey(rt => rt.Id);

        builder.Property(rt => rt.TokenHash).HasMaxLength(200).IsRequired();
        builder.Property(rt => rt.DeviceInfo).HasMaxLength(200);
        builder.Property(rt => rt.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");

        builder.HasIndex(rt => rt.TokenHash)
               .IsUnique()
               .HasDatabaseName("UQ_RefreshTokens_Hash");

        // Filtered index: only active (non-revoked) tokens per user
        builder.HasIndex(rt => new { rt.UserId, rt.RevokedAt })
               .HasFilter("RevokedAt IS NULL")
               .HasDatabaseName("IX_RefreshTokens_User_Active");

        builder.HasOne(rt => rt.User)
               .WithMany(u => u.RefreshTokens)
               .HasForeignKey(rt => rt.UserId)
               .OnDelete(DeleteBehavior.Cascade)
               .HasConstraintName("FK_RefreshTokens_User");

        builder.HasOne(rt => rt.ReplacedBy)
               .WithMany()
               .HasForeignKey(rt => rt.ReplacedByTokenId)
               .IsRequired(false)
               .OnDelete(DeleteBehavior.NoAction)
               .HasConstraintName("FK_RefreshTokens_Replacement");
    }
}
