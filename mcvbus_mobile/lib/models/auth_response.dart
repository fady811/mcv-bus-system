import 'user.dart';

/// Shape of POST /auth/login and POST /auth/refresh responses.
class AuthResponse {
  final String accessToken;
  final String refreshToken;
  final int expiresIn; // seconds — always 300 (5 min)
  final UserProfile user;

  const AuthResponse({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresIn,
    required this.user,
  });

  factory AuthResponse.fromJson(Map<String, dynamic> json) {
    return AuthResponse(
      accessToken:  json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
      expiresIn:    json['expiresIn'] as int,
      user:         UserProfile.fromJson(json['user'] as Map<String, dynamic>),
    );
  }
}

/// RFC 7807 Problem Details shape returned for every error response.
class ApiError {
  final String type;
  final String title;
  final int status;
  final String code;
  final Map<String, List<String>>? errors;

  const ApiError({
    required this.type,
    required this.title,
    required this.status,
    required this.code,
    this.errors,
  });

  factory ApiError.fromJson(Map<String, dynamic> json) {
    Map<String, List<String>>? errors;
    if (json['errors'] != null) {
      errors = (json['errors'] as Map<String, dynamic>).map(
        (k, v) => MapEntry(k, List<String>.from(v as List)),
      );
    }
    return ApiError(
      type:    json['type']    as String? ?? '',
      title:   json['title']   as String? ?? 'An error occurred',
      status:  json['status']  as int? ?? 0,
      code:    json['code']    as String? ?? 'UNKNOWN',
      errors:  errors,
    );
  }
}

/// Typed result used throughout the service layer.
sealed class Result<T> {
  const Result();
}

class Success<T> extends Result<T> {
  final T data;
  const Success(this.data);
}

class Failure<T> extends Result<T> {
  final String code;
  final String message;
  final Map<String, List<String>>? fieldErrors;

  /// Populated for 429 responses — seconds until the client may retry.
  /// Parsed from the `Retry-After` response header.
  final int? retryAfterSeconds;

  const Failure(
    this.code,
    this.message, {
    this.fieldErrors,
    this.retryAfterSeconds,
  });
}
