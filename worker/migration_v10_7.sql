-- v10.7.0 Faz A migration: cron_runs, scrape_anomalies, notification_logs detail columns, mk_briefs code_version
CREATE TABLE IF NOT EXISTS cron_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  ok INTEGER NOT NULL DEFAULT 1,
  detail TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_cron_runs_name_ts ON cron_runs(name, started_at DESC);

CREATE TABLE IF NOT EXISTS scrape_anomalies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER,
  url TEXT NOT NULL DEFAULT '',
  old_price REAL,
  new_price REAL,
  source TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scrape_anomalies_ts ON scrape_anomalies(created_at DESC);

ALTER TABLE notification_logs ADD COLUMN title TEXT DEFAULT '';
ALTER TABLE notification_logs ADD COLUMN body TEXT DEFAULT '';
ALTER TABLE notification_logs ADD COLUMN url TEXT DEFAULT '';
ALTER TABLE notification_logs ADD COLUMN product_id INTEGER;
ALTER TABLE notification_logs ADD COLUMN read_at TEXT;

ALTER TABLE mk_briefs ADD COLUMN code_version TEXT DEFAULT '';

-- Z2: Remove bogus 639 TL shopify_json row on product 11 (itsbasic)
DELETE FROM price_history WHERE product_id = 11 AND price_try = 639 AND source = 'shopify_json';
DELETE FROM alert_state WHERE product_id = 11;

-- Z6: Clean bogus ["Ara","Diğer"] sizes on Lowera #8 to verified Shopify sizes
UPDATE products
SET sizes_json = '[{"size":"XS","in_stock":false},{"size":"S","in_stock":false},{"size":"M","in_stock":true},{"size":"L","in_stock":false}]'
WHERE id = 8 AND sizes_json LIKE '%"Ara"%';

-- Z5: Clean any remaining HTML entities in webview_events
UPDATE webview_events SET title = REPLACE(title, '&quot;', '"') WHERE title LIKE '%&quot;%';

-- Z8: Invalidate stale 2026-12-18 morning brief cache
DELETE FROM mk_briefs WHERE brief_date = '2026-12-18';

-- Z9: Mark expired 2026 IPOs as 'islem' and postponed ('Ertelendi') as 'taslak'
UPDATE mk_ipos
SET stage = 'islem'
WHERE stage IN ('talep', 'spk')
  AND (
    demand_end LIKE '%Haziran 2026%' OR demand_end LIKE '%Temmuz 2026%'
    OR demand_end LIKE '%Ağustos 2026%' OR demand_end LIKE '%Eylül 2026%'
    OR demand_end LIKE '%Ekim 2026%' OR demand_end LIKE '%Kasım 2026%'
  );

UPDATE mk_ipos
SET stage = 'taslak'
WHERE stage IN ('talep', 'spk') AND LOWER(demand_end) LIKE '%ertelendi%';
