/// ProfileScreen — Phase 10: Shared: Profile & Settings.
///
/// Shown to both Employee and Driver roles. Displays the current user's
/// name, employee number, and role badge; offers a change-password form;
/// and a logout button.
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../models/user.dart';
import '../../store/auth_provider.dart';
import '../../store/profile_provider.dart';
import '../../utils/enums.dart';
import '../../utils/result.dart';
import '../../widgets/glass_card.dart';

const _bg      = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);
const _amber   = Color(0xFFF59E0B);

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _formKey        = GlobalKey<FormState>();
  final _currentPwCtrl  = TextEditingController();
  final _newPwCtrl      = TextEditingController();
  final _confirmPwCtrl  = TextEditingController();

  bool _showCurrent = false;
  bool _showNew     = false;

  @override
  void initState() {
    super.initState();
    // Best-effort refresh so name/role reflect the latest server state.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(profileProvider.notifier).refreshProfile();
    });
  }

  @override
  void dispose() {
    _currentPwCtrl.dispose();
    _newPwCtrl.dispose();
    _confirmPwCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    final result = await ref.read(profileProvider.notifier).changePassword(
      currentPassword: _currentPwCtrl.text,
      newPassword:      _newPwCtrl.text,
    );

    if (!mounted) return;

    switch (result) {
      case Success():
        _currentPwCtrl.clear();
        _newPwCtrl.clear();
        _confirmPwCtrl.clear();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Password changed successfully'),
            backgroundColor: Colors.green,
            behavior: SnackBarBehavior.floating,
          ),
        );
      case Failure():
        // errorMessage is shown inline below the form via profileProvider state
        break;
    }
  }

  Future<void> _confirmLogout() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: _surface,
        title: const Text('Log out?', style: TextStyle(color: Colors.white)),
        content: const Text(
          'You will need to sign in again to continue.',
          style: TextStyle(color: Colors.white70),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Log out', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      await ref.read(authProvider.notifier).logout();
      if (mounted) context.go('/login');
    }
  }

  @override
  Widget build(BuildContext context) {
    final user  = ref.watch(authProvider).user;
    final state = ref.watch(profileProvider);

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        title: const Text('Profile', style: TextStyle(color: Colors.white)),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _ProfileHeader(user: user),
              const SizedBox(height: 24),

              const Text(
                'Change Password',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 12),

              GlassCard(
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextFormField(
                        controller:  _currentPwCtrl,
                        obscureText: !_showCurrent,
                        style: const TextStyle(color: Colors.white),
                        decoration: InputDecoration(
                          labelText:  'Current Password',
                          prefixIcon: const Icon(Icons.lock_outline, color: Colors.white54),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _showCurrent ? Icons.visibility_off : Icons.visibility,
                              color: Colors.white54,
                            ),
                            onPressed: () => setState(() => _showCurrent = !_showCurrent),
                          ),
                        ),
                        validator: (v) =>
                            (v == null || v.isEmpty) ? 'Current password is required' : null,
                      ),
                      const SizedBox(height: 14),
                      TextFormField(
                        controller:  _newPwCtrl,
                        obscureText: !_showNew,
                        style: const TextStyle(color: Colors.white),
                        decoration: InputDecoration(
                          labelText:  'New Password',
                          prefixIcon: const Icon(Icons.lock_reset_outlined, color: Colors.white54),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _showNew ? Icons.visibility_off : Icons.visibility,
                              color: Colors.white54,
                            ),
                            onPressed: () => setState(() => _showNew = !_showNew),
                          ),
                        ),
                        validator: (v) {
                          if (v == null || v.isEmpty) return 'New password is required';
                          if (v.length < 8) return 'Must be at least 8 characters';
                          return null;
                        },
                      ),
                      const SizedBox(height: 14),
                      TextFormField(
                        controller:  _confirmPwCtrl,
                        obscureText: !_showNew,
                        style: const TextStyle(color: Colors.white),
                        decoration: const InputDecoration(
                          labelText:  'Confirm New Password',
                          prefixIcon: Icon(Icons.check_circle_outline, color: Colors.white54),
                        ),
                        validator: (v) {
                          if (v == null || v.isEmpty) return 'Please confirm the new password';
                          if (v != _newPwCtrl.text) return 'Passwords do not match';
                          return null;
                        },
                      ),

                      if (state.errorMessage != null) ...[
                        const SizedBox(height: 14),
                        Text(
                          state.errorMessage!,
                          style: const TextStyle(color: Colors.red, fontSize: 13),
                        ),
                      ],

                      const SizedBox(height: 18),
                      FilledButton.icon(
                        onPressed: state.isSubmitting ? null : _submit,
                        icon: state.isSubmitting
                            ? const SizedBox(
                                width: 18, height: 18,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                              )
                            : const Icon(Icons.save_outlined),
                        label: Text(state.isSubmitting ? 'Saving…' : 'Change Password'),
                        style: FilledButton.styleFrom(
                          backgroundColor: _amber,
                          foregroundColor: Colors.black,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 32),

              OutlinedButton.icon(
                onPressed: _confirmLogout,
                icon:  const Icon(Icons.logout, color: Colors.red),
                label: const Text('Log Out', style: TextStyle(color: Colors.red)),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Colors.red),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Header card ──────────────────────────────────────────────────────────

class _ProfileHeader extends StatelessWidget {
  final UserProfile? user;
  const _ProfileHeader({required this.user});

  @override
  Widget build(BuildContext context) {
    final fullName       = user?.fullName ?? '—';
    final employeeNumber = user?.employeeNumber ?? '—';
    final role            = user?.role;

    final (roleLabel, roleColor) = switch (role) {
      UserRole.driver     => ('Driver', _amber),
      UserRole.admin      => ('Admin', Colors.purpleAccent),
      UserRole.superAdmin => ('Super Admin', Colors.purpleAccent),
      _                    => ('Employee', Colors.blueAccent),
    };

    return GlassCard(
      child: Row(
        children: [
          CircleAvatar(
            radius: 32,
            backgroundColor: roleColor.withAlpha(40),
            child: Icon(
              role == UserRole.driver ? Icons.directions_bus_rounded : Icons.person_rounded,
              color: roleColor,
              size: 32,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  fullName,
                  style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Text(
                  employeeNumber,
                  style: const TextStyle(color: Colors.white54, fontSize: 13, fontFamily: 'monospace'),
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color:        roleColor.withAlpha(35),
                    borderRadius: BorderRadius.circular(20),
                    border:       Border.all(color: roleColor.withAlpha(90)),
                  ),
                  child: Text(
                    roleLabel,
                    style: TextStyle(color: roleColor, fontSize: 11, fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
