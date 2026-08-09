namespace McvBus.Domain.Entities;

public class Stop
{
    public int StopId { get; set; }
    public string StopName { get; set; } = string.Empty;
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public int GeofenceRadius { get; set; } = 500;
    public DateTime CreatedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
    public int? DeletedBy { get; set; }
    public byte[]? RowVersion { get; set; }

    public User? Deleter { get; set; }
    public ICollection<RouteStop> RouteStops { get; set; } = [];
    public ICollection<EmployeeRoute> EmployeeRoutes { get; set; } = [];
}
