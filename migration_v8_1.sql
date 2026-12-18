-- Hayye Market v8.1 Migration: v8.0-b (Kupon Kanallari) + v8.0-c (Telegram Bot & Web Push) + v8.0-d (Dogal Dille Kurallar)
INSERT OR IGNORE INTO telegram_channels (username, label, active) VALUES ('indirimkodu', 'İndirim Kodu & Kuponlar', 1);
INSERT OR IGNORE INTO telegram_channels (username, label, active) VALUES ('kuponkodlari', 'Kupon Kodları TR', 1);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL DEFAULT '',
  auth TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT 'iPhone / Tarayıcı',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telegram_bot_links (
  chat_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auto_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  prompt_text TEXT NOT NULL,
  parsed_json TEXT NOT NULL DEFAULT '{}',
  active INTEGER NOT NULL DEFAULT 1,
  last_triggered_at TEXT NOT NULL DEFAULT '',
  trigger_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auto_rules_user ON auto_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_push_subs_user ON push_subscriptions(user_id);
