-- SneakyPaws v2 Migration SQL
ALTER TABLE cats ADD COLUMN equipped_furniture TEXT NOT NULL DEFAULT '[]';
ALTER TABLE cats ADD COLUMN active_effect TEXT DEFAULT NULL;
ALTER TABLE cats ADD COLUMN effect_expires_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cats ADD COLUMN mbti TEXT NOT NULL DEFAULT 'INTJ';
ALTER TABLE cats ADD COLUMN photo_album TEXT NOT NULL DEFAULT '[]';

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
