/// ProfileService — business logic for Phase 10: Profile & Settings.
///
/// Wraps [AuthApi] calls that don't belong to the login/refresh/logout flow
/// (`GET /auth/me`, `POST /auth/change-password`) and exposes [Result]-typed
/// returns so the UI never sees raw [DioException] (see Flutter_Standards.md §5).
library;

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show debugPrint;
import '../api/auth_api.dart';
import '../models/user.dart';
import '../store/auth_provider.dart';
import '../utils/result.dart';

class ProfileService {
  final AuthApi _api;
  final AuthNotifier _auth;

  const ProfileService(this._api, this._auth);

  /// GET /auth/me — refresh the local user profile from the server.
  Future<Result<UserProfile>> refreshProfile() async {
    try {
      final user = await _api.me();
      _auth.updateUser(user);
      return Success(user);
    } on DioException catch (e) {
      return Failure(_codeOf(e), _messageOf(e));
    } catch (e, stack) {
      debugPrint('[ProfileService] unexpected error: $e\n$stack');
      return const Failure('UNKNOWN', 'Something went wrong. Please try again.');
    }
  }

  /// POST /auth/change-password
  ///
  /// On success, all other sessions are revoked server-side — this device's
  /// session remains valid until the current access token expires.
  Future<Result<void>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    try {
      await _api.changePassword(
        currentPassword: currentPassword,
        newPassword:     newPassword,
      );
      return const Success(null);
    } on DioException catch (e) {
      final data = e.response?.data;

      // 422: collect field-level errors ("Current password is incorrect", etc.)
      if (e.response?.statusCode == 422 && data is Map) {
        final errors = data['errors'] as Map<String, dynamic>?;
        final fieldMsg = errors?.values
            .expand((v) => v is List ? v.cast<String>() : [v.toString()])
            .join('\n');
        return Failure(_codeOf(e), fieldMsg ?? _messageOf(e));
      }

      return Failure(_codeOf(e), _messageOf(e));
    } catch (e, stack) {
      debugPrint('[ProfileService] unexpected error: $e\n$stack');
      return const Failure('UNKNOWN', 'Something went wrong. Please try again.');
    }
  }

  // ── Error mapping ────────────────────────────────────────────────────────

  String _codeOf(DioException e) {
    final data = e.response?.data;
    if (data is Map) return (data['code'] as String?) ?? 'UNKNOWN';
    if (e.response?.statusCode == 401) return 'UNAUTHORIZED';
    return 'NETWORK_ERROR';
  }

  String _messageOf(DioException e) {
    final data = e.response?.data;
    if (data is Map) return (data['title'] as String?) ?? 'Something went wrong. Please try again.';
    if (e.response?.statusCode == 401) return 'Not authenticated. Please log in again.';
    return 'No connection. Please try again.';
  }
}
