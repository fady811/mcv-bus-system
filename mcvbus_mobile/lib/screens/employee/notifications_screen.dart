/// NotificationsScreen — Phase 3: Employee notification inbox.
///
/// Features:
///   • Grouped list: Today / Yesterday / Earlier
///   • Colored icon per notification type
///   • Unread blue dot, cleared on tap (optimistic)
///   • "Mark all read" in the app bar
///   • Pull-to-refresh
///   • Infinite scroll (load more on reaching the bottom)
///   • Empty state and error state
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../models/notification.dart';
import '../../store/notification_provider.dart';
import '../../utils/enums.dart';

// ── Icon / colour helpers ─────────────────────────────────────────────────

Color _typeColor(NotificationType t) {
  return switch (t) {
    NotificationType.arrival   => const Color(0xFF22C55E), // green
    NotificationType.delay     => const Color(0xFFF59E0B), // amber
    NotificationType.incident  => const Color(0xFFEF4444), // red
    NotificationType.approval  => const Color(0xFF3B82F6), // blue
    NotificationType.reminder  => const Color(0xFF9CA3AF), // grey
    NotificationType.broadcast => const Color(0xFFA855F7), // purple
  };
}

IconData _typeIcon(NotificationType t) {
  return switch (t) {
    NotificationType.arrival   => Icons.directions_bus_rounded,
    NotificationType.delay     => Icons.schedule,
    NotificationType.incident  => Icons.warning_amber_rounded,
    NotificationType.approval  => Icons.check_circle_outline,
    NotificationType.reminder  => Icons.notifications_outlined,
    NotificationType.broadcast => Icons.campaign_outlined,
  };
}

// ── Screen ────────────────────────────────────────────────────────────────

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state    = ref.watch(notificationProvider);
    final notifier = ref.read(notificationProvider.notifier);

    return RefreshIndicator(
      color:       const Color(0xFFF59E0B),
      onRefresh:   notifier.loadAll,
      child: CustomScrollView(
        slivers: [
          SliverAppBar(
            pinned:          true,
            title:           const Text('Notifications'),
            backgroundColor: const Color(0xFF161B22),
            forceElevated:   true,
            actions: [
              if (state.unreadCount > 0)
                TextButton(
                  onPressed: notifier.markAllRead,
                  child: const Text(
                    'Mark all read',
                    style: TextStyle(
                      color:    Color(0xFFF59E0B),
                      fontSize: 13,
                    ),
                  ),
                ),
            ],
          ),

          // ── Loading skeleton ────────────────────────────────────────
          if (state.isLoading && state.notifications.isEmpty)
            const SliverFillRemaining(
              child: Center(
                child: CircularProgressIndicator(
                  color: Color(0xFFF59E0B),
                ),
              ),
            )

          // ── Error ───────────────────────────────────────────────────
          else if (state.error != null && state.notifications.isEmpty)
            SliverFillRemaining(
              child: _ErrorState(onRetry: notifier.loadAll),
            )

          // ── Empty ───────────────────────────────────────────────────
          else if (state.notifications.isEmpty)
            const SliverFillRemaining(
              child: _EmptyState(),
            )

          // ── List ────────────────────────────────────────────────────
          else ...[
            ..._buildGroupedSliver(state, notifier, context),

            // Load-more indicator / end sentinel
            if (state.isLoading)
              const SliverToBoxAdapter(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(
                    child: CircularProgressIndicator(
                      color:       Color(0xFFF59E0B),
                      strokeWidth: 2,
                    ),
                  ),
                ),
              )
            else if (state.hasMore)
              SliverToBoxAdapter(
                child: _LoadMoreButton(onTap: notifier.loadMore),
              ),

            const SliverToBoxAdapter(child: SizedBox(height: 24)),
          ],
        ],
      ),
    );
  }

  List<Widget> _buildGroupedSliver(
    NotificationState state,
    NotificationNotifier notifier,
    BuildContext context,
  ) {
    final grouped = state.grouped;
    final sliver  = <Widget>[];

    grouped.forEach((label, items) {
      // Section header
      sliver.add(
        SliverToBoxAdapter(
          child: _SectionHeader(label: label),
        ),
      );

      // Items
      sliver.add(
        SliverList(
          delegate: SliverChildBuilderDelegate(
            (ctx, i) => _NotificationTile(
              notification: items[i],
              onTap: () {
                notifier.markRead(items[i].notificationId);
                _navigate(context, items[i]);
              },
            ),
            childCount: items.length,
          ),
        ),
      );
    });

    return sliver;
  }

  void _navigate(BuildContext context, NotificationDto n) {
    if (n.relatedEntityType == null) return;
    // Deep-link map per spec:
    //   "Trip"     → /employee (track screen — Phase 2)
    //   "Request"  → /employee/requests (Phase 4)
    //   "Incident" → driver only — no-op here
    switch (n.relatedEntityType) {
      case 'Trip':
        context.go('/employee');
      case 'Request':
        context.go('/employee/requests');
    }
  }
}

// ── Sub-widgets ───────────────────────────────────────────────────────────

class _SectionHeader extends StatelessWidget {
  final String label;
  const _SectionHeader({required this.label});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 8),
      child: Text(
        label,
        style: const TextStyle(
          color:      Colors.white38,
          fontSize:   12,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.8,
        ),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  final NotificationDto notification;
  final VoidCallback    onTap;

  const _NotificationTile({
    required this.notification,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final color  = _typeColor(notification.notificationType);
    final icon   = _typeIcon(notification.notificationType);
    final isRead = notification.isRead;
    final timeAgo = _formatTime(notification.createdAt);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(color: Colors.white.withAlpha(13)),
            ),
            color: isRead
                ? Colors.transparent
                : Colors.white.withAlpha(8),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Colored icon
              Container(
                width:  40,
                height: 40,
                decoration: BoxDecoration(
                  color:        color.withAlpha(30),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: color, size: 20),
              ),
              const SizedBox(width: 12),

              // Title + body
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            notification.title,
                            style: TextStyle(
                              color:      Colors.white,
                              fontSize:   14,
                              fontWeight: isRead
                                  ? FontWeight.normal
                                  : FontWeight.w600,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          timeAgo,
                          style: const TextStyle(
                            color:    Colors.white38,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      notification.body,
                      style: TextStyle(
                        color:    Colors.white.withAlpha(153),
                        fontSize: 13,
                        height:   1.4,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),

              // Unread dot
              if (!isRead)
                Container(
                  width:  8,
                  height: 8,
                  margin: const EdgeInsets.only(top: 5),
                  decoration: const BoxDecoration(
                    color:  Color(0xFF3B82F6),
                    shape:  BoxShape.circle,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  String _formatTime(DateTime utc) {
    final local = utc.toLocal();
    final now   = DateTime.now();
    final diff  = now.difference(local);

    if (diff.inMinutes < 1)  return 'just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours   < 24) return '${diff.inHours}h ago';
    if (diff.inDays    < 7)  return '${diff.inDays}d ago';
    return '${local.day}/${local.month}/${local.year}';
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.notifications_none_rounded,
            size:  64,
            color: Colors.white.withAlpha(51),
          ),
          const SizedBox(height: 16),
          const Text(
            'No notifications yet',
            style: TextStyle(
              color:      Colors.white54,
              fontSize:   16,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            "You're all caught up.",
            style: TextStyle(
              color:    Colors.white.withAlpha(77),
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  final VoidCallback onRetry;
  const _ErrorState({required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.cloud_off_rounded, size: 48, color: Colors.white24),
          const SizedBox(height: 12),
          const Text(
            'Could not load notifications',
            style: TextStyle(color: Colors.white54, fontSize: 15),
          ),
          const SizedBox(height: 16),
          TextButton(
            onPressed: onRetry,
            child: const Text(
              'Try again',
              style: TextStyle(color: Color(0xFFF59E0B)),
            ),
          ),
        ],
      ),
    );
  }
}

class _LoadMoreButton extends StatelessWidget {
  final VoidCallback onTap;
  const _LoadMoreButton({required this.onTap});

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: onTap,
      child: const Text(
        'Load more',
        style: TextStyle(color: Color(0xFFF59E0B)),
      ),
    );
  }
}
