/// RequestsScreen — employee's own request history with Active / History tabs.
library;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../models/request.dart';
import '../../store/request_provider.dart';
import '../../utils/enums.dart';
import 'new_request_screen.dart';

// ── Constants ─────────────────────────────────────────────────────────────

const _amber   = Color(0xFFF59E0B);
const _surface = Color(0xFF161B22);
const _bg      = Color(0xFF0D1117);

// ── Screen ────────────────────────────────────────────────────────────────

class RequestsScreen extends ConsumerStatefulWidget {
  const RequestsScreen({super.key});

  @override
  ConsumerState<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends ConsumerState<RequestsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  // ── New request ───────────────────────────────────────────────────────────

  Future<void> _openNewRequest() async {
    final result = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const NewRequestScreen()),
    );
    if (!mounted) return;
    if (result == 'submitted') {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Request submitted successfully.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  // ── Withdraw ──────────────────────────────────────────────────────────────

  Future<void> _confirmWithdraw(RequestDto req) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: _surface,
        title: const Text('Withdraw Request',
            style: TextStyle(color: Colors.white)),
        content: Text(
          'Are you sure you want to withdraw this ${req.typeLabel} request?',
          style: const TextStyle(color: Colors.white70),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child:
                const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Withdraw', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;

    final errorCode =
        await ref.read(requestProvider.notifier).withdraw(req.requestId);
    if (!mounted) return;

    if (errorCode != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            errorCode == 'ALREADY_REVIEWED'
                ? 'This request has already been reviewed and cannot be withdrawn.'
                : 'Failed to withdraw request. Please try again.',
          ),
          behavior:        SnackBarBehavior.floating,
          backgroundColor: Colors.red,
        ),
      );
    }
  }

  // ── Build ─────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(requestProvider);

    return Scaffold(
      backgroundColor: _bg,
      body: Column(
        children: [
          // Tab bar
          ColoredBox(
            color: _surface,
            child: TabBar(
              controller:        _tabs,
              indicatorColor:    _amber,
              labelColor:        _amber,
              unselectedLabelColor: Colors.white54,
              tabs: [
                Tab(text: 'Active (${state.active.length})'),
                Tab(text: 'History (${state.history.length})'),
              ],
            ),
          ),

          // Content
          Expanded(
            child: state.isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: _amber, strokeWidth: 2),
                  )
                : state.error != null
                    ? _buildError(state.error!)
                    : TabBarView(
                        controller: _tabs,
                        children: [
                          _buildList(state.active,  isActive: true),
                          _buildList(state.history, isActive: false),
                        ],
                      ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        // EmployeeHomeScreen keeps every tab alive via IndexedStack, so this
        // FAB and TrackScreen's refresh FAB are mounted at the same time —
        // without a unique tag both fall back to Flutter's shared default
        // hero tag and collide ("multiple heroes share the same tag").
        heroTag:       'requestsFab',
        onPressed:     _openNewRequest,
        backgroundColor: _amber,
        foregroundColor: Colors.black,
        icon:          const Icon(Icons.add),
        label:         const Text(
          'New Request',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
      ),
    );
  }

  Widget _buildError(String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.red, size: 48),
            const SizedBox(height: 12),
            Text(
              error,
              style:     const TextStyle(color: Colors.white54),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: ref.read(requestProvider.notifier).loadRequests,
              icon:      const Icon(Icons.refresh),
              label:     const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildList(List<RequestDto> items, {required bool isActive}) {
    if (items.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              isActive ? Icons.inbox_outlined : Icons.history,
              size:  56,
              color: Colors.white12,
            ),
            const SizedBox(height: 12),
            Text(
              isActive
                  ? 'No active requests'
                  : 'No past requests',
              style: const TextStyle(color: Colors.white38, fontSize: 15),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color:    _amber,
      onRefresh: ref.read(requestProvider.notifier).loadRequests,
      child: ListView.separated(
        padding:   const EdgeInsets.fromLTRB(16, 16, 16, 100),
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (ctx, i) {
          final req = items[i];
          return _RequestCard(
            request:        req,
            onWithdraw:     isActive
                ? () => _confirmWithdraw(req)
                : null,
          );
        },
      ),
    );
  }
}

// ── Request Card ──────────────────────────────────────────────────────────

class _RequestCard extends StatelessWidget {
  final RequestDto    request;
  final VoidCallback? onWithdraw;

  const _RequestCard({required this.request, this.onWithdraw});

  // ── Status chip appearance ────────────────────────────────────────────

  static const _statusMeta = {
    RequestStatus.pending:   (label: 'Pending',   color: Color(0xFFF59E0B)),
    RequestStatus.approved:  (label: 'Approved',  color: Color(0xFF22C55E)),
    RequestStatus.rejected:  (label: 'Rejected',  color: Color(0xFFEF4444)),
    RequestStatus.cancelled: (label: 'Withdrawn', color: Color(0xFF6B7280)),
  };

  // ── Type icon ─────────────────────────────────────────────────────────

  static const _typeIcons = {
    'RouteChange':         Icons.route_outlined,
    'Absence':             Icons.event_busy_outlined,
    'LateArrival':         Icons.alarm_outlined,
    'TemporaryStopChange': Icons.place_outlined,
  };

  // ── Date formatting ───────────────────────────────────────────────────

  String _formatDate(String ymd) {
    // ymd = "YYYY-MM-DD"
    final parts = ymd.split('-');
    if (parts.length != 3) return ymd;
    return '${parts[2]}/${parts[1]}/${parts[0]}';
  }

  String _timeAgo(DateTime dt) {
    final diff = DateTime.now().difference(dt);
    if (diff.inDays > 0) return '${diff.inDays}d ago';
    if (diff.inHours > 0) return '${diff.inHours}h ago';
    if (diff.inMinutes > 0) return '${diff.inMinutes}m ago';
    return 'just now';
  }

  @override
  Widget build(BuildContext context) {
    final meta   = _statusMeta[request.status];
    final icon   = _typeIcons[request.requestType] ?? Icons.help_outline;
    final color  = meta?.color ?? Colors.white54;
    final label  = meta?.label ?? request.status.name;

    return Container(
      padding:    const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color:        Colors.white.withAlpha(8),
        borderRadius: BorderRadius.circular(12),
        border:       Border.all(color: Colors.white.withAlpha(15)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header row: type icon + label + status chip
          Row(
            children: [
              Container(
                width:  38,
                height: 38,
                decoration: BoxDecoration(
                  color:        _amber.withAlpha(25),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: _amber, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  request.typeLabel,
                  style: const TextStyle(
                    color:      Colors.white,
                    fontSize:   15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              // Status chip
              Container(
                padding:    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color:        color.withAlpha(30),
                  borderRadius: BorderRadius.circular(20),
                  border:       Border.all(color: color.withAlpha(80)),
                ),
                child: Text(
                  label,
                  style: TextStyle(
                    color:      color,
                    fontSize:   12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 10),
          const Divider(color: Colors.white10, height: 1),
          const SizedBox(height: 10),

          // Date + submitted at
          Row(
            children: [
              const Icon(Icons.calendar_today_outlined,
                  size: 13, color: Colors.white38),
              const SizedBox(width: 4),
              Text(
                'For ${_formatDate(request.targetDate)}',
                style: const TextStyle(color: Colors.white54, fontSize: 12),
              ),
              const Spacer(),
              Text(
                'Submitted ${_timeAgo(request.createdAt)}',
                style: const TextStyle(color: Colors.white38, fontSize: 12),
              ),
            ],
          ),

          // Admin note (if present)
          if (request.adminNote != null && request.adminNote!.isNotEmpty) ...[
            const SizedBox(height: 8),
            Container(
              padding:    const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color:        Colors.white.withAlpha(8),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(Icons.comment_outlined,
                      size: 13, color: Colors.white38),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      request.adminNote!,
                      style: const TextStyle(
                          color: Colors.white54, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
          ],

          // Withdraw button (only on pending requests)
          if (onWithdraw != null) ...[
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                onPressed: onWithdraw,
                icon:      const Icon(Icons.cancel_outlined,
                    size: 16, color: Colors.red),
                label:     const Text(
                  'Withdraw',
                  style: TextStyle(color: Colors.red, fontSize: 13),
                ),
                style: TextButton.styleFrom(
                  padding:         const EdgeInsets.symmetric(
                      horizontal: 12, vertical: 4),
                  backgroundColor: Colors.red.withAlpha(15),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
