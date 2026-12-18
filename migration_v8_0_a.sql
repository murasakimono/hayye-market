-- Hayye Market v8.0-a Migration: 10 Gün Kuralı + Sessiz Sürpriz Radarı + Arzu Termometresi
ALTER TABLE products ADD COLUMN list_price_try REAL;
ALTER TABLE products ADD COLUMN desire_score INTEGER NOT NULL DEFAULT 3;

CREATE TABLE IF NOT EXISTS special_dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  date_mmdd TEXT NOT NULL,
  notify_days_before INTEGER NOT NULL DEFAULT 14,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_special_dates_user ON special_dates(user_id);
