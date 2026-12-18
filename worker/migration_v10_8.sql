-- Hayye Market v10.8.0 Faz B migration:
-- N1: user_store_sizes (Mağaza Bazlı Beden Profili)
-- N12: grocery_items (Ev Market Sepeti — marketfiyati.org.tr)
-- N6: store_complaints (Şikayetvar Karnesi)

CREATE TABLE IF NOT EXISTS user_store_sizes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  store_host TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'top',
  size_label TEXT NOT NULL,
  fit_note TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, store_host, category)
);
CREATE INDEX IF NOT EXISTS idx_user_store_sizes_user ON user_store_sizes(user_id, store_host);

CREATE TABLE IF NOT EXISTS grocery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL DEFAULT 1,
  query TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'adet',
  best_market TEXT NOT NULL DEFAULT '',
  best_price_try REAL NOT NULL DEFAULT 0,
  best_title TEXT NOT NULL DEFAULT '',
  all_prices_json TEXT NOT NULL DEFAULT '[]',
  checked INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_grocery_items_ws ON grocery_items(workspace_id, checked);

CREATE TABLE IF NOT EXISTS store_complaints (
  store_host TEXT PRIMARY KEY,
  brand_slug TEXT NOT NULL DEFAULT '',
  brand_name TEXT NOT NULL DEFAULT '',
  score REAL,
  complaint_count INTEGER NOT NULL DEFAULT 0,
  solved_pct REAL,
  url TEXT NOT NULL DEFAULT '',
  fetched_at TEXT NOT NULL
);
