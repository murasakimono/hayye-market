-- Hayye Market v10.9.0 Faz C migration:
-- N2: boutique_swipes + taste_profile (Butik Kaydır & İlayda Eşleşme)
-- N3: outfits + outfit_items (Kombin Stüdyosu)

CREATE TABLE IF NOT EXISTS boutique_swipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  item_key TEXT NOT NULL,
  store_host TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  price_try REAL NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL DEFAULT 'pass',
  tags_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, item_key)
);
CREATE INDEX IF NOT EXISTS idx_boutique_swipes_user ON boutique_swipes(user_id, decision);
CREATE INDEX IF NOT EXISTS idx_boutique_swipes_key ON boutique_swipes(item_key, decision);

CREATE TABLE IF NOT EXISTS taste_profile (
  user_id INTEGER PRIMARY KEY,
  preferred_stores_json TEXT NOT NULL DEFAULT '{}',
  preferred_tags_json TEXT NOT NULL DEFAULT '{}',
  price_sweet_min REAL NOT NULL DEFAULT 0,
  price_sweet_max REAL NOT NULL DEFAULT 0,
  like_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS outfits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  occasion TEXT NOT NULL DEFAULT 'Günlük',
  season TEXT NOT NULL DEFAULT '4 Mevsim',
  notes TEXT NOT NULL DEFAULT '',
  initial_total_try REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_outfits_ws ON outfits(workspace_id, id DESC);

CREATE TABLE IF NOT EXISTS outfit_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outfit_id INTEGER NOT NULL,
  product_id INTEGER,
  slot TEXT NOT NULL DEFAULT 'top',
  custom_title TEXT NOT NULL DEFAULT '',
  custom_image TEXT NOT NULL DEFAULT '',
  custom_price_try REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (outfit_id) REFERENCES outfits(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_outfit_items_outfit ON outfit_items(outfit_id);
