-- Hayye Market v6.0.0 Migration
-- Profil avatar/durum, Kasa & Portföy, Piyasa İddiası, Abonelik Bekçisi, Kargo Merkezi, En İyi Av Oylaması, Ek Telegram Kanalları

ALTER TABLE users ADD COLUMN avatar_data TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN status_text TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN status_updated_at TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS portfolio_holdings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  asset_code TEXT NOT NULL,
  asset_name TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 0,
  avg_cost_try REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_portfolio_user ON portfolio_holdings(user_id);

CREATE TABLE IF NOT EXISTS market_predictions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pred_date TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  display_name TEXT NOT NULL,
  asset_code TEXT NOT NULL,
  direction TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(pred_date, user_id, asset_code)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Dijital',
  amount_try REAL NOT NULL DEFAULT 0,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  billing_day INTEGER NOT NULL DEFAULT 1,
  card_name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);

CREATE TABLE IF NOT EXISTS cargo_trackings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  carrier TEXT NOT NULL,
  tracking_no TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  last_status TEXT NOT NULL DEFAULT 'Beklemede',
  last_detail TEXT NOT NULL DEFAULT '',
  delivered INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cargo_user ON cargo_trackings(user_id);

CREATE TABLE IF NOT EXISTS group_deal_votes (
  deal_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (deal_id, user_id)
);

INSERT OR IGNORE INTO telegram_channels (username, label, active, last_fetched)
VALUES
  ('ucuz_ucak', 'Ucuz Uçak Bileti & Vizesiz Fırsatlar', 1, ''),
  ('dhsicak_firsatlar', 'DH Sıcak Fırsatlar', 1, ''),
  ('aktuelkatalogturkiye', 'Aktüel Katalog Türkiye', 1, ''),
  ('freegamesinfo', 'Ücretsiz Oyunlar (Steam/Epic/GOG)', 1, ''),
  ('oyunindirim', 'Oyun İndirimleri | Ucuza Oyna', 1, ''),
  ('kozmetikindirim', 'Kozmetik İndirim', 1, '');
