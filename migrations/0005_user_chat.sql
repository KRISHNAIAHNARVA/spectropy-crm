CREATE TABLE IF NOT EXISTS user_chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender_id TEXT NOT NULL, recipient_id TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS user_chat_pair ON user_chat_messages (sender_id, recipient_id, created_at);
