/// SignalRService — WebSocket client for the ASP.NET Core SignalR hub.
///
/// Implements the JSON hub protocol (record-separator framing,  = 0x1e).
/// The backend uses WebSockets transport with skip-negotiation — JWT is passed
/// as a query parameter (`?access_token=`) because browser WebSocket upgrade
/// requests do not forward custom headers.
///
/// Reconnect back-off: 0, 2 s, 5 s, 10 s, 30 s (mirrors admin dashboard).
///
/// NOTE: The backend SignalR hub is deferred (Phase 6). This service connects
/// gracefully and degrades to "offline" mode until the hub is available.
library;

import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart' show debugPrint;
import 'package:web_socket_channel/web_socket_channel.dart';
import '../utils/constants.dart';

/// Record separator byte used by SignalR JSON protocol to delimit messages.
const _recordSeparator = '';

/// Reconnect delays matching the admin dashboard config.
const _reconnectDelays = [
  Duration.zero,
  Duration(seconds: 2),
  Duration(seconds: 5),
  Duration(seconds: 10),
  Duration(seconds: 30),
];

enum HubConnectionState { disconnected, connecting, connected, reconnecting }

typedef EventHandler = void Function(List<dynamic> args);

class SignalRService {
  final String Function() _getAccessToken;

  WebSocketChannel? _channel;
  HubConnectionState _state = HubConnectionState.disconnected;
  final Map<String, List<EventHandler>> _handlers = {};
  int _reconnectAttempt = 0;
  bool _isStopped = false;

  void Function(bool offline)? onConnectionChanged;

  SignalRService({required String Function() getAccessToken})
      : _getAccessToken = getAccessToken;

  HubConnectionState get state => _state;
  bool get isConnected => _state == HubConnectionState.connected;

  // ── Connection lifecycle ──────────────────────────────────────────────

  Future<void> start() async {
    if (_state != HubConnectionState.disconnected) return;
    _isStopped = false;
    _reconnectAttempt = 0;
    await _connect();
  }

  Future<void> stop() async {
    _isStopped = true;
    await _channel?.sink.close();
    _channel = null;
    _setState(HubConnectionState.disconnected);
  }

  Future<void> _connect() async {
    if (_isStopped) return;
    _setState(HubConnectionState.connecting);

    try {
      final token = _getAccessToken();
      final uri = Uri.parse('${AppConstants.hubUrl}?access_token=$token');

      _channel = WebSocketChannel.connect(uri);

      // Send SignalR JSON protocol handshake
      _channel!.sink.add(
        '${jsonEncode({'protocol': 'json', 'version': 1})}$_recordSeparator',
      );

      _setState(HubConnectionState.connected);
      _reconnectAttempt = 0;
      onConnectionChanged?.call(false);

      _channel!.stream.listen(
        _onMessage,
        onError: (_) => _scheduleReconnect(),
        onDone: _scheduleReconnect,
      );
    } catch (e) {
      debugPrint('[SignalR] Connection failed: $e');
      _setState(HubConnectionState.disconnected);
      onConnectionChanged?.call(true);
      _scheduleReconnect();
    }
  }

  void _scheduleReconnect() {
    if (_isStopped) return;
    _setState(HubConnectionState.reconnecting);
    onConnectionChanged?.call(true);

    final delay = _reconnectAttempt < _reconnectDelays.length
        ? _reconnectDelays[_reconnectAttempt]
        : _reconnectDelays.last;
    _reconnectAttempt++;

    Future.delayed(delay, () async {
      if (!_isStopped) {
        _setState(HubConnectionState.disconnected);
        await _connect();
      }
    });
  }

  // ── Message handling ──────────────────────────────────────────────────

  void _onMessage(dynamic raw) {
    final parts = (raw as String).split(_recordSeparator);
    for (final part in parts) {
      if (part.trim().isEmpty) continue;
      try {
        final msg = jsonDecode(part) as Map<String, dynamic>;
        final type = msg['type'] as int?;
        // type 1 = Invocation (server → client hub event)
        if (type == 1) {
          final method = msg['target'] as String?;
          final args   = msg['arguments'] as List<dynamic>? ?? [];
          if (method != null) {
            _dispatch(method, args);
          }
        }
        // type 6 = Ping — no response needed for WebSocket transport
      } catch (e) {
        debugPrint('[SignalR] Parse error: $e');
      }
    }
  }

  void _dispatch(String method, List<dynamic> args) {
    final handlers = _handlers[method.toLowerCase()];
    if (handlers == null) return;
    for (final h in handlers) {
      h(args);
    }
  }

  // ── Hub method invocation ─────────────────────────────────────────────

  /// Send a hub method invocation to the server.
  Future<void> invoke(String method, {List<dynamic> args = const []}) async {
    if (!isConnected) return;
    final msg = jsonEncode({
      'type':      1,
      'target':    method,
      'arguments': args,
    });
    _channel!.sink.add('$msg$_recordSeparator');
  }

  // ── Event subscription ────────────────────────────────────────────────

  /// Register a handler for a server-sent event.
  void on(String method, EventHandler handler) {
    _handlers
        .putIfAbsent(method.toLowerCase(), () => [])
        .add(handler);
  }

  /// Remove all handlers for a method.
  void off(String method) {
    _handlers.remove(method.toLowerCase());
  }

  void _setState(HubConnectionState s) => _state = s;
}
