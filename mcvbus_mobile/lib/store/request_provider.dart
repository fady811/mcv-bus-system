/// Request state — Riverpod Notifier for the My Requests screen.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/requests_api.dart';
import '../models/request.dart';
import '../utils/enums.dart';

// ── State ─────────────────────────────────────────────────────────────────

class RequestState {
  final List<RequestDto> requests;
  final bool   isLoading;
  final String? error;

  /// True while POST /requests is in flight.
  final bool isSubmitting;

  /// Error message from a failed submit or withdraw.
  final String? actionError;

  const RequestState({
    this.requests    = const [],
    this.isLoading   = false,
    this.error,
    this.isSubmitting = false,
    this.actionError,
  });

  /// Requests still awaiting review.
  List<RequestDto> get active =>
      requests.where((r) => r.status == RequestStatus.pending).toList();

  /// Reviewed requests.
  List<RequestDto> get history =>
      requests.where((r) => r.status != RequestStatus.pending).toList();

  RequestState copyWith({
    List<RequestDto>? requests,
    bool?   isLoading,
    String? error,
    bool?   isSubmitting,
    String? actionError,
    bool    clearError       = false,
    bool    clearActionError = false,
  }) {
    return RequestState(
      requests:     requests     ?? this.requests,
      isLoading:    isLoading    ?? this.isLoading,
      error:        clearError   ? null : error       ?? this.error,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      actionError:  clearActionError ? null : actionError ?? this.actionError,
    );
  }
}

// ── Notifier ──────────────────────────────────────────────────────────────

class RequestNotifier extends Notifier<RequestState> {
  late RequestsApi _api;

  @override
  RequestState build() {
    _api = ref.read(requestsApiProvider);
    Future.microtask(loadRequests);
    return const RequestState(isLoading: true);
  }

  // ── Load ────────────────────────────────────────────────────────────────

  Future<void> loadRequests() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final requests = await _api.getMyRequests();
      // Sort: newest first
      requests.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      state = state.copyWith(requests: requests, isLoading: false);
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
    }
  }

  // ── Submit ───────────────────────────────────────────────────────────────

  /// Returns null on success, an error code string on failure.
  Future<String?> submit(NewRequestBody body) async {
    state = state.copyWith(isSubmitting: true, clearActionError: true);
    try {
      final created = await _api.submit(body);
      // Prepend new request to the list
      state = state.copyWith(
        requests:     [created, ...state.requests],
        isSubmitting: false,
      );
      return null;
    } on Exception catch (e) {
      final msg = e.toString();
      // Extract code from DioException message if possible
      final code = msg.contains('DUPLICATE_REQUEST')
          ? 'DUPLICATE_REQUEST'
          : msg.contains('VALIDATION_ERROR')
              ? 'VALIDATION_ERROR'
              : 'ERROR';
      state = state.copyWith(isSubmitting: false, actionError: code);
      return code;
    }
  }

  // ── Withdraw ─────────────────────────────────────────────────────────────

  Future<String?> withdraw(int requestId) async {
    // Optimistic: mark as cancelled
    final updated = state.requests.map((r) {
      return r.requestId == requestId
          ? RequestDto(
              requestId:   r.requestId,
              requestType: r.requestType,
              targetDate:  r.targetDate,
              status:      RequestStatus.cancelled,
              reason:      r.reason,
              adminNote:   r.adminNote,
              createdAt:   r.createdAt,
              reviewedAt:  r.reviewedAt,
            )
          : r;
    }).toList();
    state = state.copyWith(requests: updated);

    final errorCode = await _api.withdraw(requestId);
    if (errorCode != null) {
      // Revert on error
      await loadRequests();
    }
    return errorCode;
  }

  void clearActionError() {
    state = state.copyWith(clearActionError: true);
  }
}

// ── Provider stubs ────────────────────────────────────────────────────────

final requestsApiProvider = Provider<RequestsApi>((_) =>
    throw UnimplementedError('requestsApiProvider must be overridden in main.dart'));

final requestProvider =
    NotifierProvider<RequestNotifier, RequestState>(RequestNotifier.new);
