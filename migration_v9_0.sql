-- Hayye Market v9.0 Migration — Piyasa (BIST, TEFAS, Halka Arz, Karne, Sanal Portfoy, Sabah Gazetesi)
CREATE TABLE IF NOT EXISTS mk_instruments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'stock', -- 'stock' | 'fund' | 'ipo' | 'index'
  name TEXT NOT NULL,
  sector TEXT NOT NULL DEFAULT 'Diğer',
  index_tags TEXT NOT NULL DEFAULT 'BIST100',
  katilim_ok INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mk_watch (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  instrument_id INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, instrument_id)
);

CREATE TABLE IF NOT EXISTS mk_bars (
  instrument_id INTEGER NOT NULL,
  bar_date TEXT NOT NULL, -- YYYY-MM-DD
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  adj_close REAL NOT NULL,
  volume REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (instrument_id, bar_date)
);

CREATE TABLE IF NOT EXISTS mk_fundamentals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instrument_id INTEGER NOT NULL,
  period TEXT NOT NULL, -- 2026Q3
  announced_at TEXT NOT NULL,
  revenue REAL,
  net_income REAL,
  equity REAL,
  debt REAL,
  operating_cf REAL,
  pe_ratio REAL,
  pb_ratio REAL,
  roe_pct REAL,
  created_at TEXT NOT NULL,
  UNIQUE(instrument_id, period)
);

CREATE TABLE IF NOT EXISTS mk_news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instrument_id INTEGER,
  source TEXT NOT NULL,
  kap_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'general',
  direction REAL NOT NULL DEFAULT 0, -- -1..+1
  impact REAL NOT NULL DEFAULT 0,    -- 0..1
  classifier TEXT NOT NULL DEFAULT 'rule', -- 'rule' | 'workers_ai'
  summary TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  published_at TEXT NOT NULL,
  title_hash TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS mk_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instrument_id INTEGER NOT NULL,
  signal_date TEXT NOT NULL, -- YYYY-MM-DD
  label TEXT NOT NULL,       -- 'Al' | 'Alma' | 'Sat'
  score REAL NOT NULL,
  tech_score REAL NOT NULL DEFAULT 0,
  news_score REAL NOT NULL DEFAULT 0,
  fund_score REAL NOT NULL DEFAULT 0,
  confidence INTEGER NOT NULL DEFAULT 50,
  is_candidate INTEGER NOT NULL DEFAULT 0,
  speculative_flag INTEGER NOT NULL DEFAULT 0,
  regime TEXT NOT NULL DEFAULT 'normal', -- 'normal' | 'storm'
  reasons_json TEXT NOT NULL DEFAULT '[]',
  flip_condition TEXT NOT NULL DEFAULT '',
  weight_version INTEGER NOT NULL DEFAULT 1,
  price_try REAL NOT NULL,
  bist100_close REAL NOT NULL DEFAULT 0,
  usd_try REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(instrument_id, signal_date)
);

CREATE TABLE IF NOT EXISTS mk_outcomes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  signal_id INTEGER NOT NULL,
  horizon_days INTEGER NOT NULL, -- 5 | 20 | 60
  return_pct REAL NOT NULL,
  bist100_return_pct REAL NOT NULL,
  excess_return_pct REAL NOT NULL,
  usd_return_pct REAL NOT NULL DEFAULT 0,
  ppf_return_pct REAL NOT NULL DEFAULT 0,
  is_hit INTEGER NOT NULL,
  evaluated_at TEXT NOT NULL,
  UNIQUE(signal_id, horizon_days)
);

CREATE TABLE IF NOT EXISTS mk_weights (
  version INTEGER PRIMARY KEY AUTOINCREMENT,
  tech_w REAL NOT NULL DEFAULT 0.50,
  news_w REAL NOT NULL DEFAULT 0.20,
  fund_w REAL NOT NULL DEFAULT 0.30,
  locked INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT 'Başlangıç ağırlıkları (v1)',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mk_ipos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company TEXT NOT NULL,
  symbol TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'taslak', -- 'taslak' | 'spk_onay' | 'talep' | 'islem'
  demand_start TEXT NOT NULL DEFAULT '',
  demand_end TEXT NOT NULL DEFAULT '',
  price_try REAL NOT NULL DEFAULT 0,
  total_lots INTEGER NOT NULL DEFAULT 0,
  dist_method TEXT NOT NULL DEFAULT 'Bireysele Eşit',
  broker TEXT NOT NULL DEFAULT '',
  katilim_ok INTEGER NOT NULL DEFAULT 0,
  discount_pct REAL NOT NULL DEFAULT 0,
  prospectus_url TEXT NOT NULL DEFAULT '',
  trading_date TEXT NOT NULL DEFAULT '',
  first_10d_pct REAL,
  label TEXT NOT NULL DEFAULT 'Bekle',
  confidence INTEGER NOT NULL DEFAULT 50,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mk_briefs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  brief_date TEXT NOT NULL,
  content_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, brief_date)
);

CREATE TABLE IF NOT EXISTS mk_paper_trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  instrument_id INTEGER NOT NULL,
  symbol TEXT NOT NULL,
  entry_price_try REAL NOT NULL,
  amount_try REAL NOT NULL DEFAULT 10000,
  shares REAL NOT NULL,
  entry_bist100 REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open', -- 'open' | 'closed'
  exit_price_try REAL,
  pnl_try REAL,
  pnl_pct REAL,
  opened_at TEXT NOT NULL,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS mk_dismissed_candidates (
  user_id INTEGER NOT NULL,
  instrument_id INTEGER NOT NULL,
  dismissed_at TEXT NOT NULL,
  PRIMARY KEY (user_id, instrument_id)
);

CREATE INDEX IF NOT EXISTS idx_mk_bars_inst_date ON mk_bars(instrument_id, bar_date DESC);
CREATE INDEX IF NOT EXISTS idx_mk_signals_date ON mk_signals(signal_date DESC);
CREATE INDEX IF NOT EXISTS idx_mk_signals_inst ON mk_signals(instrument_id, signal_date DESC);
CREATE INDEX IF NOT EXISTS idx_mk_news_inst ON mk_news(instrument_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_mk_paper_user ON mk_paper_trades(user_id, status);

INSERT OR IGNORE INTO mk_weights (version, tech_w, news_w, fund_w, locked, reason, created_at)
VALUES (1, 0.50, 0.20, 0.30, 0, 'Başlangıç ağırlıkları: Teknik %50, Haber %20, Temel %30', '2026-12-18T00:00:00Z');
