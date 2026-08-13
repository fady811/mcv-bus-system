/// EmployeeHomeScreen — bottom-nav shell for the employee flow.
///
/// Tab 0: TrackScreen         (Phase 2 — live bus tracking)
/// Tab 1: NotificationsScreen (Phase 3 — notifications inbox)
/// Tab 2: RequestsScreen      (Phase 4 — My Requests)
/// Tab 3: HistoryScreen       (Phase 5 — Trip History & Ratings)
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../store/auth_provider.dart';
import '../../store/notification_provider.dart';
import '../../store/ui_provider.dart';
import 'track_screen.dart';
import 'notifications_screen.dart';
import 'requests_screen.dart';
import 'history_screen.dart';

class EmployeeHomeScreen extends ConsumerStatefulWidget {
  const EmployeeHomeScreen({super.key});

  @override
  ConsumerState<EmployeeHomeScreen> createState() => _EmployeeHomeScreenState();
}

class _EmployeeHomeScreenState extends ConsumerState<EmployeeHomeScreen> {
  @override
  Widget build(BuildContext context) {
    final user         = ref.watch(authProvider).user;
    final unreadCount  = ref.watch(
      notificationProvider.select((s) => s.unreadCount),
    );
    // Shared with FCM deep-link handling — a "Request"/"Trip" notification
    // tap sets this provider to jump straight to the relevant tab.
    final tabIndex = ref.watch(employeeTabIndexProvider);

    return Scaffold(
      backgroundColor: const Color(0xFF0D1117),

      // AppBar only on non-tracking tabs
      appBar: tabIndex != 0
          ? AppBar(
              backgroundColor: const Color(0xFF161B22),
              title: Text(
                switch (tabIndex) {
                  1 => 'Notifications',
                  2 => 'My Requests',
                  _ => 'Trip History',
                },
                style: const TextStyle(color: Colors.white),
              ),
              actions: [
                // "Mark all read" — only meaningful on the Notifications tab,
                // and only shown once there's something to mark.
                if (tabIndex == 1 && unreadCount > 0)
                  TextButton(
                    onPressed: () => ref.read(notificationProvider.notifier).markAllRead(),
                    child: const Text(
                      'Mark all read',
                      style: TextStyle(color: Color(0xFFF59E0B), fontSize: 13),
                    ),
                  ),
                // Logout via profile icon
                PopupMenuButton<String>(
                  icon: const Icon(Icons.person_outline, color: Colors.white),
                  color: const Color(0xFF161B22),
                  onSelected: (value) {
                    if (value == 'profile') {
                      context.go('/employee/profile');
                    } else if (value == 'logout') {
                      ref.read(authProvider.notifier).logout();
                      context.go('/login');
                    }
                  },
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      enabled: false,
                      child: Text(
                        user?.fullName ?? '',
                        style: const TextStyle(
                          color:      Colors.white70,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    const PopupMenuDivider(),
                    const PopupMenuItem(
                      value: 'profile',
                      child: Row(
                        children: [
                          Icon(Icons.settings_outlined, color: Colors.white70, size: 16),
                          SizedBox(width: 8),
                          Text('Profile & Settings', style: TextStyle(color: Colors.white70)),
                        ],
                      ),
                    ),
                    const PopupMenuItem(
                      value: 'logout',
                      child: Row(
                        children: [
                          Icon(Icons.logout, color: Colors.red, size: 16),
                          SizedBox(width: 8),
                          Text('Logout', style: TextStyle(color: Colors.red)),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            )
          : null, // TrackScreen manages its own overlay — no AppBar on Track tab

      // IndexedStack keeps each tab alive when switching
      body: IndexedStack(
        index: tabIndex,
        children: const [
          TrackScreen(),
          NotificationsScreen(),
          RequestsScreen(),
          HistoryScreen(),
        ],
      ),

      bottomNavigationBar: NavigationBar(
        selectedIndex: tabIndex,
        onDestinationSelected: (i) => ref.read(employeeTabIndexProvider.notifier).state = i,
        destinations: [
          const NavigationDestination(
            icon:         Icon(Icons.location_on_outlined),
            selectedIcon: Icon(Icons.location_on),
            label:        'Track',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: unreadCount > 0,
              label: Text(
                unreadCount > 99 ? '99+' : '$unreadCount',
                style: const TextStyle(fontSize: 10),
              ),
              child: const Icon(Icons.notifications_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: unreadCount > 0,
              label: Text(
                unreadCount > 99 ? '99+' : '$unreadCount',
                style: const TextStyle(fontSize: 10),
              ),
              child: const Icon(Icons.notifications),
            ),
            label: 'Notifications',
          ),
          const NavigationDestination(
            icon:         Icon(Icons.list_alt_outlined),
            selectedIcon: Icon(Icons.list_alt),
            label:        'Requests',
          ),
          const NavigationDestination(
            icon:         Icon(Icons.history_outlined),
            selectedIcon: Icon(Icons.history),
            label:        'History',
          ),
        ],
      ),
    );
  }
}

