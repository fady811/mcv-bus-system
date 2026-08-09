using McvBus.Domain.Enums;

namespace McvBus.Domain.Entities;

public class Incident
{
    public int IncidentId { get; set; }
    public int TripId { get; set; }
    public int DriverId { get; set; }
    public IncidentType IncidentType { get; set; }
    public byte Severity { get; set; } = 2;
    public string? Description { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public DateTime ReportedAt { get; set; }
    public bool IsResolved { get; set; }
    public int? ResolvedBy { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public string? ResolutionNotes { get; set; }

    public Trip Trip { get; set; } = null!;
    public User Driver { get; set; } = null!;
    public User? Resolver { get; set; }
}
