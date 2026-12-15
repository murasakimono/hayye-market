CREATE TABLE IF NOT EXISTS folders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    folder_id INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    primary_url TEXT NOT NULL DEFAULT '',
    target_price_try REAL,
    updated_at TEXT NOT NULL,
    tracked_sizes TEXT NOT NULL DEFAULT '',
    sizes_json TEXT NOT NULL DEFAULT '[]',
    quick_checkout_url TEXT,
    vote_metehan TEXT NOT NULL DEFAULT '',
    vote_ilayda TEXT NOT NULL DEFAULT '',
    shared_note TEXT NOT NULL DEFAULT '',
    added_by TEXT NOT NULL DEFAULT 'Metehan',
    purchased_price_try REAL,
    purchased_at TEXT,
    snapshot_price_try REAL,
    snapshot_at TEXT,
    custom_css_selector TEXT,
    is_secret_gift INTEGER NOT NULL DEFAULT 0,
    cargo_company TEXT NOT NULL DEFAULT '',
    cargo_tracking_no TEXT NOT NULL DEFAULT '',
    warranty_months INTEGER NOT NULL DEFAULT 24,
    receipt_note TEXT NOT NULL DEFAULT '',
    wear_count INTEGER NOT NULL DEFAULT 0,
    batch_code TEXT NOT NULL DEFAULT '',
    pao_months INTEGER NOT NULL DEFAULT 24,
    foreign_eur_price REAL
);

CREATE TABLE IF NOT EXISTS offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    store_name TEXT NOT NULL,
    seller_name TEXT NOT NULL,
    price_try REAL NOT NULL,
    shipping_try REAL NOT NULL DEFAULT 0,
    in_stock INTEGER NOT NULL DEFAULT 1,
    url TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS used_listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    platform TEXT NOT NULL,
    title TEXT NOT NULL,
    price_try REAL NOT NULL,
    city TEXT NOT NULL DEFAULT 'İstanbul',
    seller_name TEXT NOT NULL DEFAULT 'Bireysel',
    param_guvende INTEGER NOT NULL DEFAULT 0,
    has_invoice_box INTEGER NOT NULL DEFAULT 0,
    photo_count INTEGER NOT NULL DEFAULT 3,
    url TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS price_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    ts TEXT NOT NULL,
    price_try REAL NOT NULL,
    usd_rate REAL NOT NULL,
    source TEXT NOT NULL,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    val TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discover_archive (
    deal_id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    price_try REAL NOT NULL,
    drop_pct REAL NOT NULL,
    url TEXT NOT NULL,
    seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_votes (
    event_id TEXT PRIMARY KEY,
    vote_metehan TEXT NOT NULL DEFAULT '',
    vote_ilayda TEXT NOT NULL DEFAULT '',
    ticket_bought INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS webview_events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    city TEXT NOT NULL,
    venue TEXT NOT NULL,
    date_label TEXT NOT NULL,
    price_label TEXT NOT NULL,
    image_url TEXT NOT NULL,
    url TEXT NOT NULL,
    source TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS webview_sessions (
    site_id TEXT PRIMARY KEY,
    connected_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'none',
    last_item_count INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT ''
);

INSERT OR IGNORE INTO folders (id, name) VALUES
  (1, 'Genel'),
  (2, 'Giyim & Inditex'),
  (3, 'Kozmetik'),
  (4, 'Yeni PC Toplama'),
  (5, 'Mutfak Çeyiz'),
  (6, '2. El Avı');
