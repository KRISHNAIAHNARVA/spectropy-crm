-- Visit selfies live in their own table: photos inside the crm_state document would soon fill it.
-- A follow-up keeps only the photo id.
CREATE TABLE IF NOT EXISTS visit_photos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
