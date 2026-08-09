namespace McvBus.Domain.Entities;

public class Route
{
    public int RouteId { get; set; }
    public string RouteName { get; set; } = string.Empty;
    public byte Direction { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
    public int? DeletedBy { get; set; }
    public byte[]? RowVersion { get; set; }

    public User? Deleter { get; set; }
    public ICollection<RouteStop> RouteStops { get; set; } = [];
    public ICollection<EmployeeRoute> EmployeeRoutes { get; set; } = [];
}
