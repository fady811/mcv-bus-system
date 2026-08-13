/// DriverNotificationsScreen — standalone Scaffold wrapper for the shared
/// [NotificationsScreen] body, reached via `/driver/notifications`.
///
/// Drivers legitimately receive notifications — admin broadcasts targeted at
/// the Driver role or "All Users", and "Trip cancelled" reminders — but until
/// now the driver side of the app had no route or entry point to view them
/// at all; the AppBar icon was a dead `onPressed: () {}`. Employee reaches
/// the same [NotificationsScreen] body embedded as a bottom-nav tab (see
/// [EmployeeHomeScreen]), which supplies its own AppBar; this screen mirrors
/// that AppBar treatment (title + "Mark all read") for the pushed-route case.
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../store/notification_provider.dart';
import '../employee/notifications_screen.dart';

const _bg      = Color(0xFF0D1117);
const _surface = Color(0xFF161B22);
const _amber   = Color(0xFFF59E0B);

class DriverNotificationsScreen extends ConsumerWidget {
  const DriverNotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unreadCount = ref.watch(notificationProvider.select((s) => s.unreadCount));

    return Scaffold(
      backgroundColor: _bg,
      appBar: AppBar(
        backgroundColor: _surface,
        title: const Text('Notifications', style: TextStyle(color: Colors.white)),
        actions: [
          if (unreadCount > 0)
            TextButton(
              onPressed: () => ref.read(notificationProvider.notifier).markAllRead(),
              child: const Text('Mark all read', style: TextStyle(color: _amber, fontSize: 13)),
            ),
        ],
      ),
      body: const NotificationsScreen(),
    );
  }
}
