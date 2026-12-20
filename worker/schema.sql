-- SneakyPaws 鬼祟肉球 Cloudflare D1 (SQLite) Schema
-- 100% 免費架構：只使用 Cloudflare Workers + D1，無需 Durable Objects

CREATE TABLE IF NOT EXISTS players (
  academy_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  coins INTEGER NOT NULL DEFAULT 100,
  credits INTEGER NOT NULL DEFAULT 0,
  last_active_at INTEGER NOT NULL,
  park_phrase TEXT DEFAULT '',
  park_phrase_at INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cats (
  academy_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  breed TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT 'default',
  born_at INTEGER NOT NULL,
  stage TEXT NOT NULL DEFAULT 'egg',
  adult_form TEXT NOT NULL DEFAULT 'elegant',
  hunger REAL NOT NULL DEFAULT 80,
  mood REAL NOT NULL DEFAULT 85,
  hygiene REAL NOT NULL DEFAULT 90,
  weight REAL NOT NULL DEFAULT 3.2,
  poop_count INTEGER NOT NULL DEFAULT 0,
  is_sick INTEGER NOT NULL DEFAULT 0,
  churu_used_today INTEGER NOT NULL DEFAULT 0,
  churu_date TEXT NOT NULL,
  last_poop_at INTEGER NOT NULL,
  last_settled_at INTEGER NOT NULL,
  equipped_item TEXT DEFAULT NULL,
  FOREIGN KEY (academy_id) REFERENCES players(academy_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academy_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  UNIQUE(academy_id, item_id),
  FOREIGN KEY (academy_id) REFERENCES players(academy_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS daily_homeworks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academy_id TEXT NOT NULL,
  hk_date TEXT NOT NULL,
  slot INTEGER NOT NULL,
  template_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_sec INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'available',
  equipped_item TEXT DEFAULT NULL,
  started_at INTEGER DEFAULT NULL,
  ends_at INTEGER DEFAULT NULL,
  diary_text TEXT DEFAULT NULL,
  reward_coins INTEGER NOT NULL DEFAULT 0,
  reward_credits INTEGER NOT NULL DEFAULT 0,
  reward_item TEXT DEFAULT NULL,
  UNIQUE(academy_id, hk_date, slot),
  FOREIGN KEY (academy_id) REFERENCES players(academy_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS room_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  visitor_nickname TEXT NOT NULL,
  visitor_breed TEXT NOT NULL,
  visitor_cat_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  resolved_at INTEGER DEFAULT NULL,
  message TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS guestbook (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  visitor_nickname TEXT NOT NULL,
  visitor_breed TEXT NOT NULL,
  action_type TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS park_duels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenger_id TEXT NOT NULL,
  challenger_nickname TEXT NOT NULL,
  challenger_breed TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  signal_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  winner_id TEXT DEFAULT NULL,
  winner_nickname TEXT DEFAULT NULL,
  winner_reaction_ms INTEGER DEFAULT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_last_active ON players(last_active_at);
CREATE INDEX IF NOT EXISTS idx_room_events_host_status ON room_events(host_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_guestbook_host_created ON guestbook(host_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_park_duels_status ON park_duels(status, expires_at);
