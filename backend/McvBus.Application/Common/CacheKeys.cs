namespace McvBus.Application.Common;

public static class CacheKeys
{
    public static string Route(int routeId) => $"route:{routeId}";
    public static string RouteList() => "routes:list";
    public static string Stop(int stopId) => $"stop:{stopId}";
    public static string StopList() => "stops:list";
    public const string PermissionCatalogue = "permissions:catalogue";

    public static readonly TimeSpan DefaultExpiry = TimeSpan.FromHours(1);
}
