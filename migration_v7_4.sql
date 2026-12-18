-- Hayye Market v7.4.0 Migration
-- #2.3 D1 tabanlı başarısız giriş deneme sınırı

CREATE TABLE IF NOT EXISTS login_rate_limits (
  ip TEXT PRIMARY KEY,
  fail_count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);
