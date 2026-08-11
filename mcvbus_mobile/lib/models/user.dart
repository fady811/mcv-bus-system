import '../utils/enums.dart';

/// The authenticated user profile returned by /auth/login and /auth/me.
class UserProfile {
  final int userId;
  final String fullName;
  final String employeeNumber;
  final UserRole role;
  final List<String> permissions;
  final int? defaultStopId;
  final bool canSelectOwnRoute;

  const UserProfile({
    required this.userId,
    required this.fullName,
    required this.employeeNumber,
    required this.role,
    required this.permissions,
    this.defaultStopId,
    required this.canSelectOwnRoute,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    return UserProfile(
      userId:           json['userId'] as int,
      fullName:         json['fullName'] as String,
      employeeNumber:   json['employeeNumber'] as String,
      role:             UserRole.fromString(json['role'] as String),
      permissions:      List<String>.from(json['permissions'] as List),
      defaultStopId:    json['defaultStopId'] as int?,
      canSelectOwnRoute: json['canSelectOwnRoute'] as bool,
    );
  }

  Map<String, dynamic> toJson() => {
    'userId':             userId,
    'fullName':           fullName,
    'employeeNumber':     employeeNumber,
    'role':               role.name,
    'permissions':        permissions,
    'defaultStopId':      defaultStopId,
    'canSelectOwnRoute':  canSelectOwnRoute,
  };

  bool get isEmployee  => role == UserRole.employee;
  bool get isDriver    => role == UserRole.driver;
  bool get isAdmin     => role == UserRole.admin || role == UserRole.superAdmin;

  /// Whether this user has the given backend permission key.
  bool hasPermission(String key) => permissions.contains(key);

  UserProfile copyWith({
    int? userId,
    String? fullName,
    String? employeeNumber,
    UserRole? role,
    List<String>? permissions,
    int? defaultStopId,
    bool? canSelectOwnRoute,
  }) {
    return UserProfile(
      userId:           userId           ?? this.userId,
      fullName:         fullName         ?? this.fullName,
      employeeNumber:   employeeNumber   ?? this.employeeNumber,
      role:             role             ?? this.role,
      permissions:      permissions      ?? this.permissions,
      defaultStopId:    defaultStopId    ?? this.defaultStopId,
      canSelectOwnRoute: canSelectOwnRoute ?? this.canSelectOwnRoute,
    );
  }
}
