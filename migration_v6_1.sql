-- Hayye Market v6.1.0 Migration
-- Kişiye özel ntfy push bildirim konusu + Grup Kupon & Banka Kampanya Panosu

ALTER TABLE users ADD COLUMN ntfy_topic TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS group_coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  author_name TEXT NOT NULL,
  title TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  bank_or_site TEXT NOT NULL DEFAULT 'Genel',
  discount_text TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO group_coupons (id, user_id, author_name, title, code, bank_or_site, discount_text, expires_at, url, created_at)
VALUES
  (1, 1, 'Hayye', 'Bankkart (Ziraat) E-Ticaret Puan Kampanyaları', '', 'Bankkart (Ziraat)', 'Kampanya sayfasını kontrol et', '', 'https://www.bankkart.com.tr/kampanyalar', datetime('now')),
  (2, 1, 'Hayye', 'Paraf (Halkbank) Alışveriş & Taksit Fırsatları', '', 'Paraf (Halkbank)', 'ParafPara & ek taksit', '', 'https://www.paraf.com.tr/tr/kampanyalar.html', datetime('now')),
  (3, 1, 'Hayye', 'Garanti Bonus E-Ticaret Kampanyaları', '', 'Bonus', 'Bonus kazanım fırsatları', '', 'https://www.bonus.com.tr/kampanyalar', datetime('now')),
  (4, 1, 'Hayye', 'Yapı Kredi World Alışveriş Kampanyaları', '', 'World', 'Worldpuan fırsatları', '', 'https://www.worldcard.com.tr/kampanyalar', datetime('now')),
  (5, 1, 'Hayye', 'İş Bankası Maximum Kampanyaları', '', 'Maximum', 'MaxiPuan fırsatları', '', 'https://www.maximum.com.tr/kampanyalar', datetime('now'));
