-- Hayye Market v10.2.0 Migration: Color siblings + Personal Boutiques Directory
ALTER TABLE products ADD COLUMN color_variants TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS boutiques (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  domain TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Streetwear',
  platform TEXT NOT NULL DEFAULT 'Özel',
  note TEXT NOT NULL DEFAULT '',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS boutique_prefs (
  user_id INTEGER NOT NULL,
  domain TEXT NOT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, domain)
);
