namespace McvBus.Domain.Entities;

public class EmployeeRoute
{
    public int UserId { get; set; }
    public int RouteId { get; set; }
    public int StopId { get; set; }
    public bool AssignedByAdmin { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public User User { get; set; } = null!;
    public Route Route { get; set; } = null!;
    public Stop Stop { get; set; } = null!;
}
