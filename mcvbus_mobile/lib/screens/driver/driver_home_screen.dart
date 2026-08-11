/// DriverHomeScreen — placeholder for Phase 3 (Driver Schedule).
///
/// Phase 3 replaces this with the trip schedule list, active-trip indicator,
/// and quick-action buttons (Start Trip, Report Incident).
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../store/auth_provider.dart';

class DriverHomeScreen extends ConsumerWidget {
  const DriverHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).user;

    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),
      appBar: AppBar(
        backgroundColor: const Color(0xFF161B22),
        title: const Text('My Schedule', style: TextStyle(color: Colors.white)),
        actions: [
          IconButton(
            icon: const Icon(Icons.notifications_outlined, color: Colors.white),
            onPressed: () {},
          ),
        ],
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.calendar_today_rounded,
              color: Color(0xFFF59E0B),
              size:  64,
            ),
            const SizedBox(height: 16),
            Text(
              'Welcome, ${user?.fullName ?? ''}',
              style: const TextStyle(color: Colors.white, fontSize: 18),
            ),
            const SizedBox(height: 8),
            const Text(
              'Driver schedule coming in Phase 3',
              style: TextStyle(color: Colors.white54, fontSize: 14),
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.go('/driver/trip-start'),
        backgroundColor: const Color(0xFFF59E0B),
        foregroundColor: Colors.black,
        icon:  const Icon(Icons.play_arrow_rounded),
        label: const Text('Start Trip'),
      ),
    );
  }
}
