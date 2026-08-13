/// SplashScreen — shown on cold launch.
///
/// Boot sequence:
///   1. Display MCV logo with amber pulse animation for [AppConstants.splashDuration].
///   2. Simultaneously attempt to restore the session via refresh token.
///   3. After the duration (and after restore attempt completes):
///      - Session restored → navigate to role-based home screen.
///      - No session       → navigate to /login.
///
/// The [AuthService.tryRestoreSession] call and the timer run in parallel
/// so there is no extra wait on slow networks.
library;

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../services/auth_service.dart';
import '../../store/auth_provider.dart';
import '../../utils/constants.dart';
import '../../utils/enums.dart';
import '../../utils/fcm_setup.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;
  late Animation<double>   _pulseAnim;

  @override
  void initState() {
    super.initState();

    _pulseController = AnimationController(
      vsync:    this,
      duration: const Duration(milliseconds: 900),
    )..repeat(reverse: true);

    _pulseAnim = Tween<double>(begin: 0.85, end: 1.15).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    _boot();
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  Future<void> _boot() async {
    final authService = ref.read(authServiceProvider);

    // Run restore + minimum splash delay in parallel
    final results = await Future.wait([
      authService.tryRestoreSession(),
      Future.delayed(AppConstants.splashDuration),
    ]);

    if (!mounted) return;

    final sessionRestored = results[0] as bool;
    if (sessionRestored) {
      final user = ref.read(authProvider).user;
      if (user != null) setupFcmForUser(ref, user);
      final home = user?.role == UserRole.driver ? '/driver' : '/employee';
      context.go(home);
    } else {
      context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0D1117), // deep navy
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Amber pulsing bus logo
            ScaleTransition(
              scale: _pulseAnim,
              child: Container(
                width:  96,
                height: 96,
                decoration: BoxDecoration(
                  color:        const Color(0xFFF59E0B).withAlpha(26),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: const Icon(
                  Icons.directions_bus_rounded,
                  color: Color(0xFFF59E0B),
                  size: 56,
                ),
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'MCV Bus',
              style: TextStyle(
                color:      Colors.white,
                fontSize:   28,
                fontWeight: FontWeight.bold,
                letterSpacing: 1.2,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Smart Employee Transport',
              style: TextStyle(
                color:    Colors.white.withAlpha(128),
                fontSize: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Provider wiring ───────────────────────────────────────────────────────

// These providers are defined here for Phase 0 and will be moved to a
// dedicated providers file when more services are added in Phase 1+.

final authApiProvider = Provider<dynamic>((ref) {
  throw UnimplementedError('Override authApiProvider in main.dart ProviderScope overrides');
});

final authServiceProvider = Provider<AuthService>((ref) {
  throw UnimplementedError('Override authServiceProvider in main.dart ProviderScope overrides');
});
