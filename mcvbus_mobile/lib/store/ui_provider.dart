/// UI state — Riverpod Notifier.
/// Holds cross-screen UI flags: SignalR connectivity, badge counts.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

class UiState {
  final bool isSignalROffline;
  final int unreadNotificationsCount;

  const UiState({
    this.isSignalROffline         = false,
    this.unreadNotificationsCount = 0,
  });

  UiState copyWith({
    bool? isSignalROffline,
    int?  unreadNotificationsCount,
  }) {
    return UiState(
      isSignalROffline:         isSignalROffline         ?? this.isSignalROffline,
      unreadNotificationsCount: unreadNotificationsCount ?? this.unreadNotificationsCount,
    );
  }
}

class UiNotifier extends Notifier<UiState> {
  @override
  UiState build() => const UiState();

  void setSignalROffline(bool offline) {
    state = state.copyWith(isSignalROffline: offline);
  }

  void setUnreadCount(int count) {
    state = state.copyWith(unreadNotificationsCount: count);
  }

  void incrementUnreadCount() {
    state = state.copyWith(
      unreadNotificationsCount: state.unreadNotificationsCount + 1,
    );
  }
}

final uiProvider = NotifierProvider<UiNotifier, UiState>(UiNotifier.new);
