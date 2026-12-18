-- Hayye Market v10.5.0 Migration (Faz 3: F-1.6, F-1.7, F-1.20, F-4.1, F-4.2, F-4.11, F-5.3, F-11.1)
ALTER TABLE products ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN gift_reserved_by INTEGER;
ALTER TABLE products ADD COLUMN low_stock_since TEXT;

CREATE TABLE IF NOT EXISTS user_size_profile (
  user_id INTEGER PRIMARY KEY,
  top_size TEXT NOT NULL DEFAULT '',
  bottom_size TEXT NOT NULL DEFAULT '',
  shoe_size TEXT NOT NULL DEFAULT '',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shared_budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  target_try REAL NOT NULL,
  folder_id INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_api_keys (
  user_id INTEGER PRIMARY KEY,
  api_key TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rate_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  asset TEXT NOT NULL,
  direction TEXT NOT NULL,
  threshold REAL NOT NULL,
  triggered INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
