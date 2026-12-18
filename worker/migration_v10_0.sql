-- Hayye Market v10.0.0 — Güvenlik, Veri Bütünlüğü, AI Bütçe & Performans Migration

CREATE TABLE IF NOT EXISTS telegram_link_codes (
  code TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rates_cache (
  id INTEGER PRIMARY KEY,
  usd_try REAL NOT NULL,
  eur_try REAL NOT NULL,
  gold_try REAL NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'price_drop',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  category TEXT NOT NULL DEFAULT 'price_drop',
  channel TEXT NOT NULL DEFAULT 'ntfy',
  sent_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_budget (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL DEFAULT 0,
  neurons INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE invite_codes ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
ALTER TABLE invite_codes ADD COLUMN expires_at TEXT DEFAULT NULL;

-- Performans İndeksleri
CREATE INDEX IF NOT EXISTS idx_price_history_prod_ts ON price_history(product_id, ts);
CREATE INDEX IF NOT EXISTS idx_offers_prod ON offers(product_id);
CREATE INDEX IF NOT EXISTS idx_used_listings_prod ON used_listings(product_id);
CREATE INDEX IF NOT EXISTS idx_pending_notif_user ON pending_notifications(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notif_logs_user_cat ON notification_logs(user_id, category, sent_at);
