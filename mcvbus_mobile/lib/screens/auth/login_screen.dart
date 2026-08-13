/// LoginScreen — Phase 1 complete implementation.
///
/// Error handling:
///   INVALID_CREDENTIALS  → inline error shown under the password field
///   ACCOUNT_DEACTIVATED  → red banner at the top of the form
///   VALIDATION_ERROR     → per-field errors from `errors` map
///   429 RATE_LIMITED     → amber countdown banner; button disabled until it expires
///   NETWORK_ERROR        → red banner (no internet / server unreachable)
///
/// FCM token is fetched before each login attempt and sent as `fcmToken`.
/// A placeholder google-services.json returns null — the login still works;
/// the server just will not deliver push notifications until configured.
library;

import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import '../../models/auth_response.dart';
import '../../store/auth_provider.dart';
import '../../utils/enums.dart';
import '../../utils/fcm_setup.dart';
import 'splash_screen.dart' show authServiceProvider;

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey         = GlobalKey<FormState>();
  final _employeeNumCtrl = TextEditingController();
  final _passwordCtrl    = TextEditingController();

  bool _isLoading    = false;
  bool _showPassword = false;

  // ── Error state ───────────────────────────────────────────────────────────

  /// Shown as a red banner above the form (ACCOUNT_DEACTIVATED, NETWORK_ERROR, …)
  String? _bannerError;

  /// Shown inline under the password field (INVALID_CREDENTIALS)
  String? _passwordFieldError;

  /// Shown inline under individual fields (422 VALIDATION_ERROR)
  Map<String, List<String>>? _fieldErrors;

  // ── 429 countdown ─────────────────────────────────────────────────────────

  int?   _rateLimitSecondsLeft;
  Timer? _countdownTimer;

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  @override
  void dispose() {
    _employeeNumCtrl.dispose();
    _passwordCtrl.dispose();
    _countdownTimer?.cancel();
    super.dispose();
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  Future<String?> _getFcmToken() async {
    // Firebase is skipped on web and when using placeholder config.
    if (kIsWeb) return null;
    try {
      return await FirebaseMessaging.instance.getToken();
    } catch (_) {
      return null;
    }
  }

  String _getDeviceInfo() {
    if (kIsWeb) return 'Web';
    try {
      // dart:io is unavailable on web, but we guarded with kIsWeb above.
      // Using a string to avoid importing dart:io directly.
      return 'Mobile';
    } catch (_) {
      return 'Unknown';
    }
  }

  void _clearErrors() {
    _bannerError       = null;
    _passwordFieldError = null;
    _fieldErrors       = null;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  Future<void> _submit() async {
    setState(_clearErrors);

    if (!_formKey.currentState!.validate()) return;

    // Respect the rate-limit countdown
    if (_rateLimitSecondsLeft != null && _rateLimitSecondsLeft! > 0) return;

    setState(() => _isLoading = true);

    final fcmToken = await _getFcmToken();
    final service  = ref.read(authServiceProvider);

    final result = await service.login(
      employeeNumber: _employeeNumCtrl.text.trim(),
      password:       _passwordCtrl.text,
      fcmToken:       fcmToken,
      deviceInfo:     _getDeviceInfo(),
    );

    if (!mounted) return;

    switch (result) {
      case Success():
        final user = ref.read(authProvider).user;
        if (user != null) setupFcmForUser(ref, user);
        // Route to the correct home; GoRouter redirect will also enforce this.
        context.go(user?.role == UserRole.driver ? '/driver' : '/employee');

      case Failure(:final code, :final message, :final fieldErrors, :final retryAfterSeconds):
        setState(() {
          _isLoading   = false;
          _fieldErrors = fieldErrors;

          switch (code) {
            case 'INVALID_CREDENTIALS':
              _passwordFieldError = 'Invalid employee number or password';
            case 'ACCOUNT_DEACTIVATED':
              _bannerError = 'Your account has been deactivated. '
                  'Contact your administrator.';
            case 'VALIDATION_ERROR':
              // Field-level errors are rendered via _fieldErrors map;
              // no top-level banner needed for validation failures.
              break;
            case 'RATE_LIMITED':
              // Banner is shown by _buildRateLimitBanner when retryAfterSeconds > 0
              break;
            default:
              _bannerError = message;
          }

          if (retryAfterSeconds != null) {
            _startCountdown(retryAfterSeconds);
          }
        });

        // Re-run validators so field-level errors appear immediately
        _formKey.currentState?.validate();
    }
  }

  void _startCountdown(int seconds) {
    _countdownTimer?.cancel();
    _rateLimitSecondsLeft = seconds;
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {
        _rateLimitSecondsLeft = (_rateLimitSecondsLeft ?? 1) - 1;
        if (_rateLimitSecondsLeft! <= 0) {
          _rateLimitSecondsLeft = null;
          timer.cancel();
        }
      });
    });
  }

  // ── Field error resolution ────────────────────────────────────────────────

  String? _resolveEmployeeError() {
    final errs = _fieldErrors?['employeeNumber'];
    return (errs != null && errs.isNotEmpty) ? errs.first : null;
  }

  String? _resolvePasswordError() {
    final errs = _fieldErrors?['password'];
    if (errs != null && errs.isNotEmpty) return errs.first;
    return _passwordFieldError;
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _Logo(),
                  const SizedBox(height: 40),

                  // Rate-limit countdown — shown above the error banner so
                  // the user sees the countdown immediately.
                  if (_rateLimitSecondsLeft != null) ...[
                    _RateLimitBanner(secondsLeft: _rateLimitSecondsLeft!),
                    const SizedBox(height: 12),
                  ],

                  // General error banner (ACCOUNT_DEACTIVATED, NETWORK_ERROR, …)
                  if (_bannerError != null) ...[
                    _ErrorBanner(message: _bannerError!),
                    const SizedBox(height: 12),
                  ],

                  Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // ── Employee number ──────────────────────────────
                        TextFormField(
                          controller:      _employeeNumCtrl,
                          keyboardType:    TextInputType.text,
                          textInputAction: TextInputAction.next,
                          style: const TextStyle(color: Colors.white),
                          decoration: const InputDecoration(
                            labelText:  'Employee Number',
                            hintText:   'e.g. EMP-0042',
                            prefixIcon: Icon(
                              Icons.badge_outlined,
                              color: Colors.white54,
                            ),
                          ),
                          onChanged: (_) {
                            if (_fieldErrors != null) {
                              setState(() => _fieldErrors = null);
                            }
                          },
                          validator: (v) {
                            if (v == null || v.trim().isEmpty) {
                              return 'Employee number is required';
                            }
                            return _resolveEmployeeError();
                          },
                        ),
                        const SizedBox(height: 16),

                        // ── Password ─────────────────────────────────────
                        TextFormField(
                          controller:      _passwordCtrl,
                          obscureText:     !_showPassword,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _submit(),
                          style: const TextStyle(color: Colors.white),
                          decoration: InputDecoration(
                            labelText:  'Password',
                            prefixIcon: const Icon(
                              Icons.lock_outline,
                              color: Colors.white54,
                            ),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _showPassword
                                    ? Icons.visibility_off
                                    : Icons.visibility,
                                color: Colors.white54,
                              ),
                              onPressed: () =>
                                  setState(() => _showPassword = !_showPassword),
                            ),
                          ),
                          onChanged: (_) {
                            if (_passwordFieldError != null || _fieldErrors != null) {
                              setState(() {
                                _passwordFieldError = null;
                                _fieldErrors        = null;
                              });
                            }
                          },
                          validator: (v) {
                            if (v == null || v.isEmpty) return 'Password is required';
                            return _resolvePasswordError();
                          },
                        ),
                        const SizedBox(height: 32),

                        // ── Sign In button ───────────────────────────────
                        _SignInButton(
                          isLoading:    _isLoading,
                          isRateLimited: _rateLimitSecondsLeft != null,
                          onPressed:    _submit,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ── Private sub-widgets ───────────────────────────────────────────────────
// Extracted to keep the build method readable. Not public API.

class _Logo extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width:  80,
          height: 80,
          decoration: BoxDecoration(
            color:        const Color(0xFFF59E0B).withAlpha(26),
            borderRadius: BorderRadius.circular(20),
          ),
          child: const Icon(
            Icons.directions_bus_rounded,
            color: Color(0xFFF59E0B),
            size:  48,
          ),
        ),
        const SizedBox(height: 16),
        const Text(
          'MCV Bus',
          textAlign: TextAlign.center,
          style: TextStyle(
            color:      Colors.white,
            fontSize:   26,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          'Smart Employee Transport',
          textAlign: TextAlign.center,
          style: TextStyle(
            color:    Colors.white.withAlpha(128),
            fontSize: 14,
          ),
        ),
      ],
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  final String message;
  const _ErrorBanner({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color:        Colors.red.withAlpha(26),
        borderRadius: BorderRadius.circular(8),
        border:       Border.all(color: Colors.red.withAlpha(77)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.error_outline, color: Colors.red, size: 18),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(color: Colors.red, fontSize: 13, height: 1.4),
            ),
          ),
        ],
      ),
    );
  }
}

class _RateLimitBanner extends StatelessWidget {
  final int secondsLeft;
  const _RateLimitBanner({required this.secondsLeft});

  @override
  Widget build(BuildContext context) {
    final mins    = secondsLeft ~/ 60;
    final secs    = secondsLeft % 60;
    final timeStr = mins > 0
        ? '$mins min ${secs.toString().padLeft(2, '0')} s'
        : '${secs}s';

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color:        Colors.orange.withAlpha(26),
        borderRadius: BorderRadius.circular(8),
        border:       Border.all(color: Colors.orange.withAlpha(77)),
      ),
      child: Row(
        children: [
          const Icon(Icons.timer_outlined, color: Colors.orange, size: 18),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Too many attempts. Try again in $timeStr.',
              style: const TextStyle(
                color:    Colors.orange,
                fontSize: 13,
                height:   1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SignInButton extends StatelessWidget {
  final bool    isLoading;
  final bool    isRateLimited;
  final VoidCallback onPressed;

  const _SignInButton({
    required this.isLoading,
    required this.isRateLimited,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    final isDisabled = isLoading || isRateLimited;
    return FilledButton(
      onPressed: isDisabled ? null : onPressed,
      style: FilledButton.styleFrom(
        backgroundColor:         const Color(0xFFF59E0B),
        foregroundColor:         Colors.black,
        disabledBackgroundColor: Colors.white12,
        disabledForegroundColor: Colors.white30,
        padding: const EdgeInsets.symmetric(vertical: 16),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
      ),
      child: isLoading
          ? const SizedBox(
              height: 20,
              width:  20,
              child:  CircularProgressIndicator(
                strokeWidth: 2,
                color:       Colors.black,
              ),
            )
          : const Text(
              'Sign In',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
    );
  }
}

