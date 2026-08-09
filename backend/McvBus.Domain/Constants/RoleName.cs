namespace McvBus.Domain.Constants;

public static class RoleName
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin      = "Admin";
    public const string Driver     = "Driver";
    public const string Employee   = "Employee";

    public static readonly IReadOnlyList<string> All = [SuperAdmin, Admin, Driver, Employee];
}
