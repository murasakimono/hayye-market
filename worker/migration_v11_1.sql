-- Hayye Market v11.1.0 migration:
-- Shared Couple Çeyiz (Dowry / Home Setup) System (Metehan & İlayda only)

ALTER TABLE products ADD COLUMN is_ceyiz INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS ceyiz_rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'home',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ceyiz_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  sub_category TEXT NOT NULL DEFAULT 'Genel',
  title TEXT NOT NULL,
  quantity_label TEXT NOT NULL DEFAULT '1',
  priority TEXT NOT NULL DEFAULT 'important',
  is_purchased INTEGER NOT NULL DEFAULT 0,
  purchased_candidate_id INTEGER,
  purchased_price_try REAL,
  is_gift INTEGER NOT NULL DEFAULT 0,
  purchased_at TEXT,
  purchased_note TEXT NOT NULL DEFAULT '',
  estimated_budget_try REAL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT 'Metehan',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(room_id) REFERENCES ceyiz_rooms(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ceyiz_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  product_id INTEGER,
  title TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  store_name TEXT NOT NULL DEFAULT '',
  manual_price_try REAL,
  note TEXT NOT NULL DEFAULT '',
  added_by TEXT NOT NULL DEFAULT 'Metehan',
  like_metehan INTEGER NOT NULL DEFAULT 0,
  like_ilayda INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(item_id) REFERENCES ceyiz_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ceyiz_items_room ON ceyiz_items(room_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_ceyiz_candidates_item ON ceyiz_candidates(item_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_products_is_ceyiz ON products(is_ceyiz);
