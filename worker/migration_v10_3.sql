-- Hayye Market v10.3.0 Migration (Faz 1: P0 & P1 Fixes)
CREATE TABLE IF NOT EXISTS alert_state (
  product_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  last_value TEXT NOT NULL DEFAULT '',
  last_sent_at TEXT NOT NULL,
  PRIMARY KEY (product_id, kind)
);

ALTER TABLE price_history ADD COLUMN min_price REAL;
ALTER TABLE offers ADD COLUMN match_score REAL NOT NULL DEFAULT 100;
ALTER TABLE ai_budget ADD COLUMN gemini_calls INTEGER NOT NULL DEFAULT 0;

-- Ölü Telegram kanallarını pasife al (Y8) ve doğrulanan canlı kanalları ekle (K-8.1..8.3)
UPDATE telegram_channels
SET active = 0
WHERE lower(username) IN ('freegamesinfo', 'indirimkodu', 'kozmetikindirim', 'kuponkodlari', 'oyunindirim');

INSERT OR IGNORE INTO telegram_channels (username, label, active, last_fetched)
VALUES
  ('indirimkaplani', 'İndirim Kaplanı', 1, ''),
  ('indirimhaber', 'İndirim Haber', 1, ''),
  ('firsatrobotu', 'Fırsat Robotu', 1, '');

-- Lowera #8 bozuk "Ara / Diğer" bedenlerini temizle (Y3)
UPDATE products
SET sizes_json = '[{"size":"XS","in_stock":false},{"size":"S","in_stock":false},{"size":"M","in_stock":true},{"size":"L","in_stock":false}]'
WHERE id = 8 AND primary_url LIKE '%lowera-roxy-baggy-jean%';
