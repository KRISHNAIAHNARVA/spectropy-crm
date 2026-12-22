-- SPECTROPY CRM: Live Tracker for field sales staff.
-- GPS data lives in its own tables (not in the crm_state JSON document): a day of tracking
-- produces hundreds of points per person, which would bloat every CRM save.

-- One row per Punch in → Punch out session. `day` is the salesperson's local date at punch in.
-- Distance is computed on the server from the accepted points and kept here as a running total.
CREATE TABLE IF NOT EXISTS tracker_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  start_lat REAL,
  start_lon REAL,
  end_lat REAL,
  end_lon REAL,
  distance_m REAL NOT NULL DEFAULT 0,
  point_count INTEGER NOT NULL DEFAULT 0,
  last_ts TEXT,
  last_lat REAL,
  last_lon REAL,
  last_accuracy REAL,
  last_seen_at TEXT,
  device_id TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'web',
  end_reason TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tracker_sessions_user_day ON tracker_sessions (user_id, day);
CREATE INDEX IF NOT EXISTS tracker_sessions_day ON tracker_sessions (day);
CREATE INDEX IF NOT EXISTS tracker_sessions_open ON tracker_sessions (ended_at, user_id);

-- Every accepted GPS fix (the per-instance distance log): segment_m is the distance from the
-- previous accepted point of the same session and cum_m the session total up to this point.
CREATE TABLE IF NOT EXISTS tracker_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  ts TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  accuracy REAL,
  speed REAL,
  segment_m REAL NOT NULL DEFAULT 0,
  cum_m REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tracker_points_session_ts ON tracker_points (session_id, ts);
