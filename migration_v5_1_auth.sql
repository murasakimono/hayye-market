CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    partner_workspace_id INTEGER,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS invite_codes (
    code TEXT PRIMARY KEY,
    role TEXT NOT NULL DEFAULT 'user',
    partner_workspace_id INTEGER,
    max_uses INTEGER NOT NULL DEFAULT 15,
    used_count INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

ALTER TABLE folders ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1;
ALTER TABLE sniper_watches ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1;

INSERT OR IGNORE INTO invite_codes (code, role, partner_workspace_id, max_uses, used_count, note, created_at) VALUES
  ('ILAYDA-HAYYE', 'partner', 1, 1, 0, 'İlayda özel davet kodu (ortak pano bağlı)', '2026-12-16T11:20:00.000Z'),
  ('HAYYE-DOST', 'user', NULL, 20, 0, 'Arkadaş grubu davet kodu (tamamen ayrı hesap)', '2026-12-16T11:20:00.000Z');
