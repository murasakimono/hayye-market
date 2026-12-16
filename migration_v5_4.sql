ALTER TABLE products ADD COLUMN wish_tag TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN personal_note TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS shared_lists (
    code TEXT PRIMARY KEY,
    workspace_id INTEGER NOT NULL,
    owner_name TEXT NOT NULL,
    title TEXT NOT NULL,
    folder_id INTEGER,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shared_list_claims (
    list_code TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    claimer_name TEXT NOT NULL DEFAULT 'Bir Arkadaş',
    claimed_at TEXT NOT NULL,
    PRIMARY KEY (list_code, product_id)
);

CREATE TABLE IF NOT EXISTS group_deals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    price_try REAL NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    store_name TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_polls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    question TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    image_a TEXT NOT NULL DEFAULT '',
    image_b TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_poll_votes (
    poll_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    choice TEXT NOT NULL,
    PRIMARY KEY (poll_id, user_id)
);

CREATE TABLE IF NOT EXISTS game_runs (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    started_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS game_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    display_name TEXT NOT NULL,
    month_key TEXT NOT NULL,
    score INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_scores_month ON game_scores(month_key, score DESC);

CREATE TABLE IF NOT EXISTS daily_guess_votes (
    day_key TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    display_name TEXT NOT NULL,
    guess_try REAL NOT NULL,
    actual_try REAL NOT NULL,
    diff_pct REAL NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (day_key, user_id)
);

CREATE TABLE IF NOT EXISTS telegram_channels (
    username TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    last_fetched TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS telegram_deals (
    id TEXT PRIMARY KEY,
    channel TEXT NOT NULL,
    channel_label TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    price_try REAL NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    posted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS aktuel_items (
    id TEXT PRIMARY KEY,
    market TEXT NOT NULL,
    day_label TEXT NOT NULL,
    title TEXT NOT NULL,
    price_try REAL NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);
