CREATE TABLE IF NOT EXISTS scrape_jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    target TEXT NOT NULL DEFAULT 'pc',
    payload_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'pending',
    result_json TEXT NOT NULL DEFAULT '{}',
    error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scrape_jobs_status_target ON scrape_jobs(status, target);

CREATE TABLE IF NOT EXISTS worker_heartbeats (
    worker_id TEXT PRIMARY KEY,
    last_seen TEXT NOT NULL,
    meta_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS sniper_watches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'Sahibinden',
    max_price_try REAL,
    min_discount_pct REAL NOT NULL DEFAULT 20,
    active INTEGER NOT NULL DEFAULT 1,
    last_checked TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

ALTER TABLE products ADD COLUMN last_scrape_status TEXT NOT NULL DEFAULT 'ok';
ALTER TABLE products ADD COLUMN last_scrape_at TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN last_scrape_source TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN model_code TEXT NOT NULL DEFAULT '';
