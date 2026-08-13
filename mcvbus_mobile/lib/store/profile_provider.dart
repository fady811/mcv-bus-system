/// ProfileNotifier — Phase 10: Profile & Settings state.
///
/// Owns the change-password form's submitting/error state. The profile data
/// itself (name, employee number, role) lives in [authProvider] — this
/// notifier only refreshes it via `GET /auth/me` on screen entry.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/profile_service.dart';
import '../utils/result.dart';

class ChangePasswordState {
  final bool isSubmitting;
  final String? errorMessage;
  final bool success;

  const ChangePasswordState({
    this.isSubmitting = false,
    this.errorMessage,
    this.success = false,
  });

  ChangePasswordState copyWith({
    bool? isSubmitting,
    String? errorMessage,
    bool? success,
    bool clearError = false,
  }) {
    return ChangePasswordState(
      isSubmitting: isSubmitting ?? this.isSubmitting,
      errorMessage: clearError ? null : errorMessage ?? this.errorMessage,
      success:      success ?? this.success,
    );
  }
}

class ProfileNotifier extends Notifier<ChangePasswordState> {
  late final ProfileService _service;

  @override
  ChangePasswordState build() {
    _service = ref.read(profileServiceProvider);
    return const ChangePasswordState();
  }

  /// Best-effort refresh of the cached user profile — called when the
  /// Profile screen mounts so name/role reflect the latest server state.
  Future<void> refreshProfile() => _service.refreshProfile();

  Future<Result<void>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    state = state.copyWith(isSubmitting: true, clearError: true, success: false);

    final result = await _service.changePassword(
      currentPassword: currentPassword,
      newPassword:      newPassword,
    );

    switch (result) {
      case Success():
        state = state.copyWith(isSubmitting: false, success: true);
      case Failure(:final message):
        state = state.copyWith(isSubmitting: false, errorMessage: message);
    }

    return result;
  }

  /// Clears the form's transient state (e.g. when the screen is dismissed).
  void reset() => state = const ChangePasswordState();
}

// ── Providers ─────────────────────────────────────────────────────────────

/// Overridden with a real instance in main.dart.
final profileServiceProvider = Provider<ProfileService>((ref) {
  throw UnimplementedError('Override profileServiceProvider in main.dart ProviderScope overrides');
});

final profileProvider = NotifierProvider<ProfileNotifier, ChangePasswordState>(ProfileNotifier.new);
