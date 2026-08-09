namespace McvBus.Application.DTOs.Permissions;

public record UpdateUserPermissionsRequest(IReadOnlyList<string> PermissionKeys);
