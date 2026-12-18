-- Hayye Market v7.3.0 Migration
-- #12 Abonelik gerçek yenileme tarihi + #10 Sahne spor kategorisi düzeltmesi + #11 Bozuk satıcı adı temizliği

ALTER TABLE subscriptions ADD COLUMN renewal_date TEXT NOT NULL DEFAULT '';

UPDATE subscriptions SET renewal_date = '2027-12-16' WHERE billing_cycle = 'yearly' AND name LIKE '%.com';
UPDATE subscriptions SET renewal_date = '2027-03-19' WHERE name LIKE 'Real-Debrid%';
UPDATE subscriptions SET renewal_date = '2027-03-06' WHERE name LIKE 'Yemeksepeti Pro%';

UPDATE webview_events SET category = 'spor' WHERE lower(title) LIKE '%spor kulübü%' OR lower(title) LIKE '%basketbol%' OR lower(title) LIKE '%efes%';
UPDATE offers SET store_name = ltrim(store_name, '/') WHERE store_name LIKE '/%';
