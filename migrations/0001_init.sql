-- SPECTROPY CRM: first database table.
-- Phase 1 keeps the whole CRM data as one JSON document with a version number,
-- so two people saving at once never silently overwrite each other.
CREATE TABLE IF NOT EXISTS crm_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  rev INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);
CREATE TABLE IF NOT EXISTS backups (
  rev INTEGER PRIMARY KEY,
  data TEXT NOT NULL,
  saved_at TEXT NOT NULL
);
