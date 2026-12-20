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
  created_at INTEGER NOT NULL,
  invited_by TEXT DEFAULT NULL,
  invite_count INTEGER NOT NULL DEFAULT 0,
  invite_title TEXT DEFAULT NULL,
  login_streak INTEGER NOT NULL DEFAULT 0,
  last_checkin_date TEXT NOT NULL DEFAULT '',
  last_parcel_date TEXT NOT NULL DEFAULT ''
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
  equipped_furniture TEXT NOT NULL DEFAULT '[]',
  active_effect TEXT DEFAULT NULL,
  effect_expires_at INTEGER NOT NULL DEFAULT 0,
  mbti TEXT NOT NULL DEFAULT 'INTJ',
  photo_album TEXT NOT NULL DEFAULT '[]',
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

CREATE TABLE IF NOT EXISTS playdates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host_id TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  guest_nickname TEXT NOT NULL,
  guest_cat_name TEXT NOT NULL,
  guest_breed TEXT NOT NULL,
  guest_variant TEXT NOT NULL DEFAULT 'default',
  guest_stage TEXT NOT NULL DEFAULT 'adult',
  guest_adult_form TEXT NOT NULL DEFAULT 'elegant',
  guest_equipped_item TEXT DEFAULT NULL,
  started_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gift_boxes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id TEXT NOT NULL,
  sender_nickname TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_code TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'unopened',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS expeditions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academy_id TEXT NOT NULL,
  map_id TEXT NOT NULL,
  partner_id TEXT DEFAULT NULL,
  partner_name TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress',
  started_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  loot_json TEXT DEFAULT NULL,
  log_text TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS inventory_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academy_id TEXT NOT NULL,
  material_code TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  UNIQUE(academy_id, material_code)
);

CREATE TABLE IF NOT EXISTS flea_market (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_room_id TEXT NOT NULL,
  seller_nickname TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_code TEXT NOT NULL,
  price INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'listed',
  buyer_room_id TEXT DEFAULT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gangs (
  gang_code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  total_credits INTEGER NOT NULL DEFAULT 0,
  base_coins INTEGER NOT NULL DEFAULT 0,
  unlocked_bg TEXT NOT NULL DEFAULT 'alley_base',
  weekly_title TEXT NOT NULL DEFAULT '街坊新丁',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gang_members (
  gang_code TEXT NOT NULL,
  academy_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  contributed_coins INTEGER NOT NULL DEFAULT 0,
  contributed_credits INTEGER NOT NULL DEFAULT 0,
  joined_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS meowgram_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academy_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  cat_name TEXT NOT NULL,
  breed TEXT NOT NULL,
  mbti TEXT NOT NULL,
  hk_date TEXT NOT NULL,
  content TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  UNIQUE(academy_id, hk_date)
);

CREATE INDEX IF NOT EXISTS idx_playdates_host_exp ON playdates(host_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_gift_boxes_recip ON gift_boxes(recipient_id, status);
CREATE INDEX IF NOT EXISTS idx_expeditions_acad ON expeditions(academy_id, status);
CREATE INDEX IF NOT EXISTS idx_flea_market_status ON flea_market(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_meowgram_created ON meowgram_posts(created_at DESC);

CREATE TABLE IF NOT EXISTS help_boosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  helper_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(target_type, target_id, helper_id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO app_settings (key, value) VALUES ('is_locked', 'false');
