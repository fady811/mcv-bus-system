/// Result — typed success/failure wrapper for service-layer API calls.
///
/// Per Flutter_Standards.md §5: services catch DioException and expose a
/// typed result to the UI instead of letting exceptions cross that boundary.
///
/// Usage:
/// ```dart
/// final result = await _service.startTrip(tripId);
/// switch (result) {
///   case Success(:final data): _navigateToActiveTrip(data);
///   case Failure(:final code, :final message):
///     if (code == 'TRIP_ALREADY_STARTED') { ... } else { _showError(message); }
/// }
/// ```
library;

sealed class Result<T> {
  const Result();
}

class Success<T> extends Result<T> {
  final T data;
  const Success(this.data);
}

class Failure<T> extends Result<T> {
  final String code;    // matches ErrorCodes from the backend
  final String message; // human-readable, from the RFC 7807 `title`
  const Failure(this.code, this.message);
}
