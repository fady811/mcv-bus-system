/// LocationDb — SQLite buffer for offline GPS points.
///
/// The driver app writes points here every [AppConstants.locationIntervalSeconds].
/// A background sync job drains the buffer in batches of up to
/// [AppConstants.maxBatchSize] points via POST /trips/{id}/locations.
///
/// Schema: [trip_locations] table matching the API batch payload shape.
/// Points are deleted after a confirmed upload (server acknowledges via
/// `accepted` count; duplicates and rejections are also removed since the
/// server deduplicates via `clientPointId`).
library;

import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

class LocationPoint {
  final String clientPointId; // UUID v4 — deduplication key on server
  final int    tripId;
  final double latitude;
  final double longitude;
  final double? speed;        // m/s
  final double? heading;      // 0–360 degrees
  final double? accuracyMeters;
  final double? batteryLevel; // 0.0–1.0
  final String recordedAt;   // ISO 8601 UTC
  final bool   isSynced;

  const LocationPoint({
    required this.clientPointId,
    required this.tripId,
    required this.latitude,
    required this.longitude,
    this.speed,
    this.heading,
    this.accuracyMeters,
    this.batteryLevel,
    required this.recordedAt,
    this.isSynced = false,
  });

  Map<String, dynamic> toMap() => {
    'client_point_id': clientPointId,
    'trip_id':         tripId,
    'latitude':        latitude,
    'longitude':       longitude,
    'speed':           speed,
    'heading':         heading,
    'accuracy_meters': accuracyMeters,
    'battery_level':   batteryLevel,
    'recorded_at':     recordedAt,
    'is_synced':       isSynced ? 1 : 0,
  };

  factory LocationPoint.fromMap(Map<String, dynamic> map) => LocationPoint(
    clientPointId: map['client_point_id'] as String,
    tripId:        map['trip_id']         as int,
    latitude:      map['latitude']        as double,
    longitude:     map['longitude']       as double,
    speed:         map['speed']           as double?,
    heading:       map['heading']         as double?,
    accuracyMeters: map['accuracy_meters'] as double?,
    batteryLevel:  map['battery_level']   as double?,
    recordedAt:    map['recorded_at']     as String,
    isSynced:      (map['is_synced']      as int) == 1,
  );

  /// Serialise to the shape expected by POST /trips/{id}/locations.
  Map<String, dynamic> toApiJson() => {
    'clientPointId':  clientPointId,
    'latitude':       latitude,
    'longitude':      longitude,
    if (speed          != null) 'speed':         speed,
    if (heading        != null) 'heading':        heading,
    if (accuracyMeters != null) 'accuracyMeters': accuracyMeters,
    if (batteryLevel   != null) 'batteryLevel':   batteryLevel,
    'recordedAt':     recordedAt,
  };
}

class LocationDb {
  static const String _dbName    = 'mcvbus_locations.db';
  static const int    _dbVersion = 1;
  static const String _tableName = 'trip_locations';

  Database? _db;

  Future<Database> get _database async {
    _db ??= await _open();
    return _db!;
  }

  Future<Database> _open() async {
    final path = join(await getDatabasesPath(), _dbName);
    return openDatabase(
      path,
      version: _dbVersion,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE $_tableName (
            client_point_id TEXT PRIMARY KEY,
            trip_id         INTEGER NOT NULL,
            latitude        REAL    NOT NULL,
            longitude       REAL    NOT NULL,
            speed           REAL,
            heading         REAL,
            accuracy_meters REAL,
            battery_level   REAL,
            recorded_at     TEXT    NOT NULL,
            is_synced       INTEGER NOT NULL DEFAULT 0
          )
        ''');
        // Index for fast un-synced batch retrieval
        await db.execute(
          'CREATE INDEX idx_trip_synced ON $_tableName (trip_id, is_synced)',
        );
      },
    );
  }

  /// Insert a GPS point. Uses parameterized query — never string interpolation.
  Future<void> insert(LocationPoint point) async {
    final db = await _database;
    await db.insert(
      _tableName,
      point.toMap(),
      conflictAlgorithm: ConflictAlgorithm.ignore, // duplicate clientPointId → skip
    );
  }

  /// Fetch un-synced points for [tripId], capped at [limit].
  Future<List<LocationPoint>> getPending({
    required int tripId,
    int limit = 500,
  }) async {
    final db = await _database;
    final rows = await db.query(
      _tableName,
      where:     'trip_id = ? AND is_synced = 0',
      whereArgs: [tripId],
      orderBy:   'recorded_at ASC',
      limit:     limit,
    );
    return rows.map(LocationPoint.fromMap).toList();
  }

  /// Mark points as synced after a successful upload.
  Future<void> markSynced(List<String> clientPointIds) async {
    if (clientPointIds.isEmpty) return;
    final db = await _database;
    final placeholders = List.filled(clientPointIds.length, '?').join(',');
    await db.rawUpdate(
      'UPDATE $_tableName SET is_synced = 1 WHERE client_point_id IN ($placeholders)',
      clientPointIds,
    );
  }

  /// Delete all synced points older than [before] to keep the DB small.
  Future<void> pruneOld(DateTime before) async {
    final db  = await _database;
    final iso = before.toUtc().toIso8601String();
    await db.delete(
      _tableName,
      where:     'is_synced = 1 AND recorded_at < ?',
      whereArgs: [iso],
    );
  }

  Future<void> close() async => _db?.close();
}
