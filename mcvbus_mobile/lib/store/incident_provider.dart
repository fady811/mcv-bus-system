/// IncidentProvider — Riverpod state for Phase 9: Report Incident.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/incident.dart';
import '../services/incident_service.dart';
import '../utils/enums.dart';
import '../utils/result.dart';

// ── State ─────────────────────────────────────────────────────────────────

class IncidentFormState {
  final IncidentType? selectedType;
  final int           severity;     // 1–4 matching backend Severity byte
  final String        description;
  final bool          isSubmitting;
  final String?       errorMessage; // global error (non-field)

  const IncidentFormState({
    this.selectedType,
    this.severity    = 2, // default: Low
    this.description = '',
    this.isSubmitting = false,
    this.errorMessage,
  });

  IncidentFormState copyWith({
    IncidentType? selectedType,
    int?          severity,
    String?       description,
    bool?         isSubmitting,
    String?       errorMessage,
    bool          clearError = false,
  }) {
    return IncidentFormState(
      selectedType:  selectedType  ?? this.selectedType,
      severity:      severity      ?? this.severity,
      description:   description   ?? this.description,
      isSubmitting:  isSubmitting  ?? this.isSubmitting,
      errorMessage:  clearError    ? null : errorMessage ?? this.errorMessage,
    );
  }

  bool get canSubmit => selectedType != null && !isSubmitting;
}

// ── Notifier ──────────────────────────────────────────────────────────────

class IncidentNotifier extends Notifier<IncidentFormState> {
  late IncidentService _service;

  @override
  IncidentFormState build() {
    _service = ref.read(incidentServiceProvider);
    return const IncidentFormState();
  }

  void selectType(IncidentType type) {
    state = state.copyWith(selectedType: type, clearError: true);
  }

  void setSeverity(int value) {
    state = state.copyWith(severity: value.clamp(1, 4));
  }

  void setDescription(String value) {
    state = state.copyWith(description: value);
  }

  /// Submit the report for [tripId].
  /// Returns the created [IncidentDto] on success, null on failure.
  Future<Result<IncidentDto>> submit(int tripId) async {
    if (!state.canSubmit) {
      return Failure('VALIDATION', 'Please select an incident type.');
    }

    state = state.copyWith(isSubmitting: true, clearError: true);

    final result = await _service.report(
      tripId:       tripId,
      incidentType: state.selectedType!,
      severity:     state.severity,
      description:  state.description.trim().isEmpty ? null : state.description.trim(),
    );

    switch (result) {
      case Success():
        state = const IncidentFormState(); // reset form on success
      case Failure(:final message):
        state = state.copyWith(isSubmitting: false, errorMessage: message);
    }

    return result;
  }

  void reset() => state = const IncidentFormState();
}

// ── Providers ─────────────────────────────────────────────────────────────

final incidentServiceProvider = Provider<IncidentService>((_) =>
    throw UnimplementedError('incidentServiceProvider must be overridden in main.dart'));

final incidentProvider =
    NotifierProvider<IncidentNotifier, IncidentFormState>(IncidentNotifier.new);
