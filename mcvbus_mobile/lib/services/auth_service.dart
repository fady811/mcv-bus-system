/// AuthService — business logic for authentication.
///
/// The API layer ([AuthApi]) returns raw DTOs; this service converts them
/// to typed [Result] values and coordinates state + storage updates.
library;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import '../api/auth_api.dart';
import '../models/auth_response.dart';
import '../store/auth_provider.dart';

class AuthService {
  final AuthApi _api;
  final AuthNotifier _auth;

  const AuthService(this._api, this._auth);

  /// Login with employee number + password.
  /// [fcmToken] is the Firebase Messaging token for push notifications.
  Future<Result<void>> login({
    required String employeeNumber,
    required String password,
    String? fcmToken,
    String? deviceInfo,
  }) async {
    try {
      final response = await _api.login(
        employeeNumber: employeeNumber,
        password:       password,
        fcmToken:       fcmToken,
        deviceInfo:     deviceInfo,
      );
      await _auth.setTokens(
        accessToken:  response.accessToken,
        refreshToken: response.refreshToken,
        user:         response.user,
      );
      return const Success(null);
    } on DioException catch (e) {
      return _mapDioError(e);
    }
  }

  /// Silent token refresh — called by [RefreshInterceptor] on 401.
  /// Returns the new access token on success or null on failure.
  Future<String?> refresh(String refreshToken) async {
    try {
      final response = await _api.refresh(refreshToken);
      await _auth.setTokens(
        accessToken:  response.accessToken,
        refreshToken: response.refreshToken,
        user:         response.user,
      );
      return response.accessToken;
    } on DioException {
      return null;
    }
  }

  /// Logout — revokes refresh token on server, clears local state.
  Future<void> logout() async {
    final rt = await _auth.getRefreshToken();
    if (rt != null) {
      try {
        await _api.logout(rt);
      } on DioException catch (e) {
        // 401 means already expired — proceed with local cleanup.
        if (e.response?.statusCode != 401) {
          debugPrint('[AuthService] logout failed: $e');
        }
      }
    }
    await _auth.logout();
  }

  /// App boot: tries to refresh the persisted refresh token.
  /// Returns true if a valid session was restored.
  ///
  /// After a successful refresh, calls GET /auth/me to ensure the local user
  /// object has the latest permissions and profile data.
  Future<bool> tryRestoreSession() async {
    final rt = await _auth.getRefreshToken();
    if (rt == null) return false;
    final token = await refresh(rt);
    if (token == null) return false;

    // Best-effort: refresh user profile from /auth/me.
    // Not critical — the refresh response already includes user data,
    // but /auth/me guarantees the latest permissions.
    try {
      final freshUser = await _api.me();
      _auth.updateUser(freshUser);
    } catch (e) {
      debugPrint('[AuthService] GET /auth/me failed after restore: $e');
    }
    return true;
  }

  // ── Error mapping ────────────────────────────────────────────────────────

  Failure<void> _mapDioError(DioException e) {
    // Parse Retry-After for 429 rate-limit responses.
    int? retryAfterSeconds;
    if (e.response?.statusCode == 429) {
      final raw = e.response?.headers.value('retry-after');
      if (raw != null) retryAfterSeconds = int.tryParse(raw);
      // Fallback if header is missing
      retryAfterSeconds ??= 60;
    }

    final data = e.response?.data;
    if (data == null) {
      return const Failure('NETWORK_ERROR', 'No connection. Please try again.');
    }

    // Not every error response is RFC 7807 JSON — e.g. the rate-limiter
    // returns a plain-text body ("Too many requests.") for 429. Casting
    // straight to Map threw a TypeError here that wasn't a DioException,
    // so it escaped this catch block entirely and left login() awaiting
    // forever — the screen's loading spinner never resolved either way.
    if (data is! Map<String, dynamic>) {
      return Failure(
        e.response?.statusCode == 429 ? 'RATE_LIMITED' : 'UNKNOWN',
        data is String && data.trim().isNotEmpty ? data : 'Something went wrong. Please try again.',
        retryAfterSeconds: retryAfterSeconds,
      );
    }

    final error = ApiError.fromJson(data);
    return Failure(
      error.code,
      error.title,
      fieldErrors:        error.errors,
      retryAfterSeconds:  retryAfterSeconds,
    );
  }
}

