-- Hayye Market v11.0.0 Faz D migration:
-- N7: drop_calendar (Drop & Collab Takvimi)
-- N10: mail_orders (Gmail Sipariş & Kargo Senkronu)

CREATE TABLE IF NOT EXISTS drop_calendar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL DEFAULT 1,
  brand TEXT NOT NULL,
  title TEXT NOT NULL,
  drop_date TEXT NOT NULL DEFAULT '',
  price_try REAL NOT NULL DEFAULT 0,
  image_url TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  remind_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(brand, title)
);
CREATE INDEX IF NOT EXISTS idx_drop_calendar_date ON drop_calendar(drop_date ASC);

CREATE TABLE IF NOT EXISTS mail_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  msg_id TEXT NOT NULL,
  store_name TEXT NOT NULL DEFAULT '',
  order_no TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  amount_try REAL NOT NULL DEFAULT 0,
  tracking_no TEXT NOT NULL DEFAULT '',
  cargo_company TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Sipariş Alındı',
  order_date TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, msg_id)
);
CREATE INDEX IF NOT EXISTS idx_mail_orders_user ON mail_orders(user_id, id DESC);
