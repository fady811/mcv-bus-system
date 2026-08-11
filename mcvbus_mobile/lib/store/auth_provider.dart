/// Auth state — Riverpod Notifier.
///
/// Access token lives here (memory only — never persisted).
/// Refresh token lives in flutter_secure_storage.
/// User profile lives here and is also persisted to secure storage so
/// the app can show a name on the splash screen before the refresh call.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'dart:convert';
import '../models/user.dart';
import '../utils/constants.dart';

// ── State ─────────────────────────────────────────────────────────────────

class AuthState {
  final UserProfile? user;
  final String? accessToken;
  final bool isLoading;

  const AuthState({
    this.user,
    this.accessToken,
    this.isLoading = false,
  });

  bool get isAuthenticated => accessToken != null && user != null;

  AuthState copyWith({
    UserProfile? user,
    String? accessToken,
    bool? isLoading,
    bool clearUser        = false,
    bool clearAccessToken = false,
  }) {
    return AuthState(
      user:        clearUser        ? null : user        ?? this.user,
      accessToken: clearAccessToken ? null : accessToken ?? this.accessToken,
      isLoading:   isLoading        ?? this.isLoading,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class AuthNotifier extends Notifier<AuthState> {
  late final FlutterSecureStorage _storage;

  @override
  AuthState build() {
    _storage = ref.read(secureStorageProvider);
    return const AuthState();
  }

  /// Called after a successful login or refresh response.
  Future<void> setTokens({
    required String accessToken,
    required String refreshToken,
    required UserProfile user,
  }) async {
    await _storage.write(
      key:   AppConstants.refreshTokenKey,
      value: refreshToken,
    );
    await _storage.write(
      key:   AppConstants.userKey,
      value: jsonEncode(user.toJson()),
    );
    state = AuthState(accessToken: accessToken, user: user);
  }

  /// Update only the access token (used by the refresh interceptor).
  void setAccessToken(String token) {
    state = state.copyWith(accessToken: token);
  }

  /// Current access token — read by [AuthInterceptor] synchronously.
  String? get accessToken => state.accessToken;

  /// Replace only the user profile (e.g. after a fresh GET /auth/me call).
  /// Does not touch the tokens.
  void updateUser(UserProfile user) {
    state = state.copyWith(user: user);
  }

  /// Clear all auth state and persistent tokens.
  Future<void> logout() async {
    await _storage.delete(key: AppConstants.refreshTokenKey);
    await _storage.delete(key: AppConstants.userKey);
    state = const AuthState();
  }

  /// Read persisted refresh token (used at app boot).
  Future<String?> getRefreshToken() =>
      _storage.read(key: AppConstants.refreshTokenKey);

  /// Read persisted user JSON for optimistic display before API call.
  Future<UserProfile?> getCachedUser() async {
    final raw = await _storage.read(key: AppConstants.userKey);
    if (raw == null) return null;
    try {
      return UserProfile.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }
}

// ── Providers ─────────────────────────────────────────────────────────────

/// Singleton secure storage shared across the app.
/// Uses platform defaults — on Android 23+ this maps to EncryptedSharedPreferences.
final secureStorageProvider = Provider<FlutterSecureStorage>(
  (_) => const FlutterSecureStorage(),
);

/// The auth notifier — source of truth for authentication state.
final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
