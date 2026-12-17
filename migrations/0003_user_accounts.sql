CREATE TABLE IF NOT EXISTS user_accounts (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL COLLATE NOCASE UNIQUE,
  display_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  avatar_data_url TEXT NOT NULL DEFAULT '',
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_iterations INTEGER NOT NULL,
  must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO user_accounts
  (user_id, email, display_name, phone, avatar_data_url, password_salt, password_hash,
   password_iterations, must_change_password, created_at, updated_at)
SELECT 'u1', email, display_name, phone, avatar_data_url, password_salt, password_hash,
       password_iterations, 0, created_at, updated_at
FROM superadmin_profile
WHERE id = 1;
