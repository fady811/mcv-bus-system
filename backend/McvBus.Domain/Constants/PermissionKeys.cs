namespace McvBus.Domain.Constants;

public static class PermissionKeys
{
    public const string ManageUsers        = "ManageUsers";
    public const string ManageBuses        = "ManageBuses";
    public const string ManageRoutes       = "ManageRoutes";
    public const string ScheduleTrips      = "ScheduleTrips";
    public const string ApproveRequests    = "ApproveRequests";
    public const string HandleIncidents    = "HandleIncidents";
    public const string ViewReports        = "ViewReports";
    public const string ViewLiveMap        = "ViewLiveMap";
    public const string BroadcastNotify    = "BroadcastNotify";
    public const string ManagePermissions  = "ManagePermissions";
    public const string ViewAuditLogs      = "ViewAuditLogs";

    public static readonly IReadOnlyList<string> All =
    [
        ManageUsers, ManageBuses, ManageRoutes, ScheduleTrips,
        ApproveRequests, HandleIncidents, ViewReports, ViewLiveMap,
        BroadcastNotify, ManagePermissions, ViewAuditLogs
    ];
}
