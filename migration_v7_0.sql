-- Hayye Market v7.0.0 Migration
-- Kıyafet beden stoğu alarmı (watch_size)

ALTER TABLE products ADD COLUMN watch_size TEXT NOT NULL DEFAULT '';
