namespace McvBus.Application.DTOs.Routes;

public record RouteStopItem(int StopId, int StopOrder, string ScheduledTime);

public record RouteStopDto(int RouteStopId, int StopId, string StopName, int StopOrder, string ScheduledTime);
