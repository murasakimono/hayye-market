-- Hayye Market v7.1.0 Migration
-- Kullanıcı bildirim tercihleri & Sessiz Saatler (00:00-08:00)

ALTER TABLE users ADD COLUMN ntfy_prefs_json TEXT NOT NULL DEFAULT '{"price_drop":true,"subscriptions":true,"watch_size":true,"partner_events":true,"quiet_hours":true}';
