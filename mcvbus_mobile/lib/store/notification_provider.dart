/// Notification state — Riverpod Notifier for the notifications screen.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/notifications_api.dart';
import '../models/notification.dart';
import '../services/notification_service.dart';

// ── State ─────────────────────────────────────────────────────────────────

class NotificationState {
  final List<NotificationDto> notifications;
  final int    unreadCount;
  final bool   isLoading;
  final bool   hasMore;
  final int    nextPage;
  final String? error;

  const NotificationState({
    this.notifications = const [],
    this.unreadCount   = 0,
    this.isLoading     = false,
    this.hasMore       = false,
    this.nextPage      = 1,
    this.error,
  });

  NotificationState copyWith({
    List<NotificationDto>? notifications,
    int?    unreadCount,
    bool?   isLoading,
    bool?   hasMore,
    int?    nextPage,
    String? error,
    bool    clearError = false,
  }) {
    return NotificationState(
      notifications: notifications ?? this.notifications,
      unreadCount:   unreadCount   ?? this.unreadCount,
      isLoading:     isLoading     ?? this.isLoading,
      hasMore:       hasMore       ?? this.hasMore,
      nextPage:      nextPage      ?? this.nextPage,
      error:         clearError ? null : error ?? this.error,
    );
  }

  /// Group notifications into date buckets for the section list.
  /// Returns keys "Today", "Yesterday", "Earlier" in that order.
  Map<String, List<NotificationDto>> get grouped {
    final now       = DateTime.now();
    final today     = DateTime(now.year, now.month, now.day);
    final yesterday = today.subtract(const Duration(days: 1));

    final todayItems     = <NotificationDto>[];
    final yesterdayItems = <NotificationDto>[];
    final earlierItems   = <NotificationDto>[];

    for (final n in notifications) {
      final d = DateTime(n.createdAt.toLocal().year,
                         n.createdAt.toLocal().month,
                         n.createdAt.toLocal().day);
      if (d == today)          todayItems.add(n);
      else if (d == yesterday) yesterdayItems.add(n);
      else                     earlierItems.add(n);
    }

    return {
      if (todayItems.isNotEmpty)     'Today':     todayItems,
      if (yesterdayItems.isNotEmpty) 'Yesterday': yesterdayItems,
      if (earlierItems.isNotEmpty)   'Earlier':   earlierItems,
    };
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class NotificationNotifier extends Notifier<NotificationState> {
  late NotificationService _service;

  @override
  NotificationState build() {
    _service = ref.read(notificationServiceProvider);
    // Kick off initial load after the frame — avoids calling setState during build.
    Future.microtask(loadAll);
    return const NotificationState(isLoading: true);
  }

  // ── Load ────────────────────────────────────────────────────────────────

  /// Load page 1 of notifications + unread count.
  Future<void> loadAll() async {
    state = state.copyWith(isLoading: true, clearError: true, nextPage: 1);
    try {
      final results = await Future.wait([
        _service.loadNotifications(page: 1),
        _service.getUnreadCount(),
      ]);
      final page  = results[0] as PagedResult<NotificationDto>;
      final count = results[1] as int;
      state = state.copyWith(
        notifications: page.items,
        unreadCount:   count,
        isLoading:     false,
        hasMore:       page.hasMore,
        nextPage:      2,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  /// Append the next page (infinite scroll).
  Future<void> loadMore() async {
    if (!state.hasMore || state.isLoading) return;
    state = state.copyWith(isLoading: true);
    try {
      final page = await _service.loadNotifications(page: state.nextPage);
      state = state.copyWith(
        notifications: [...state.notifications, ...page.items],
        isLoading:     false,
        hasMore:       page.hasMore,
        nextPage:      state.nextPage + 1,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  /// Refresh unread count (called after FCM foreground message).
  Future<void> refreshUnreadCount() async {
    try {
      final count = await _service.getUnreadCount();
      state = state.copyWith(unreadCount: count);
    } catch (_) {}
  }

  // ── Mark read ────────────────────────────────────────────────────────────

  /// Optimistically mark one notification as read,
  /// then confirm with the API.
  Future<void> markRead(int notificationId) async {
    // Optimistic update
    final updated = state.notifications.map((n) {
      return n.notificationId == notificationId ? n.copyWith(isRead: true) : n;
    }).toList();

    final wasUnread = state.notifications
        .any((n) => n.notificationId == notificationId && !n.isRead);

    state = state.copyWith(
      notifications: updated,
      unreadCount:   wasUnread
          ? (state.unreadCount - 1).clamp(0, 99999)
          : state.unreadCount,
    );

    try {
      await _service.markRead(notificationId);
    } catch (_) {
      // Silently ignore — 404 is expected per spec; other errors are non-critical.
    }
  }

  /// Mark every notification as read.
  Future<void> markAllRead() async {
    // Optimistic
    final updated = state.notifications
        .map((n) => n.copyWith(isRead: true))
        .toList();
    state = state.copyWith(notifications: updated, unreadCount: 0);

    try {
      await _service.markAllRead();
    } catch (e) {
      // Reload to recover from any inconsistency
      await loadAll();
    }
  }
}

// ── Provider stubs ────────────────────────────────────────────────────────

/// Override in main.dart ProviderScope with the real NotificationsApi.
final notificationsApiProvider = Provider<NotificationsApi>((_) =>
    throw UnimplementedError(
        'notificationsApiProvider must be overridden in main.dart'));

/// Override in main.dart ProviderScope with the real NotificationService.
final notificationServiceProvider = Provider<NotificationService>((_) =>
    throw UnimplementedError(
        'notificationServiceProvider must be overridden in main.dart'));

/// The notification state — read by NotificationsScreen and EmployeeHomeScreen.
final notificationProvider =
    NotifierProvider<NotificationNotifier, NotificationState>(
        NotificationNotifier.new);
