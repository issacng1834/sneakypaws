-- SneakyPaws 鬼祟肉球 Cloudflare D1 (SQLite) Schema v4
-- 100% 免費架構：只使用 Cloudflare Workers + D1

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO app_settings (key, value) VALUES ('is_locked', 'false');

-- 1. users 表：帳號、跨裝置同步密碼與版本鎖、貨幣與商業特權
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL DEFAULT '新手貓奴',
  apple_sub TEXT UNIQUE,
  invite_code TEXT NOT NULL UNIQUE,
  coins INTEGER NOT NULL DEFAULT 500,
  fish INTEGER NOT NULL DEFAULT 50,
  gems INTEGER NOT NULL DEFAULT 30,
  gacha_tickets INTEGER NOT NULL DEFAULT 2,
  sport_tickets INTEGER NOT NULL DEFAULT 0,
  furniture_shards INTEGER NOT NULL DEFAULT 0,
  glow_frame INTEGER NOT NULL DEFAULT 0,
  no_ads INTEGER NOT NULL DEFAULT 0,
  monthly_card_until INTEGER NOT NULL DEFAULT 0,
  monthly_card_last_claim TEXT NOT NULL DEFAULT '',
  free_ad_gacha_date TEXT NOT NULL DEFAULT '',
  last_offline_claim INTEGER NOT NULL,
  daily_like_date TEXT NOT NULL DEFAULT '',
  sync_pin TEXT DEFAULT NULL,
  sync_version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- 2. cats 表：2D 動畫貓咪狀態、健康值與計步運動統計
CREATE TABLE IF NOT EXISTS cats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  breed TEXT NOT NULL,
  hunger INTEGER NOT NULL DEFAULT 80,
  mood INTEGER NOT NULL DEFAULT 85,
  health INTEGER NOT NULL DEFAULT 80,
  daily_steps INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 0,
  last_step_date TEXT NOT NULL DEFAULT '',
  accessory_id TEXT DEFAULT NULL,
  owned_accessories_json TEXT NOT NULL DEFAULT '["red_collar"]',
  status TEXT NOT NULL DEFAULT 'idle',
  interacting_furniture_code TEXT DEFAULT NULL,
  outing_ends_at INTEGER DEFAULT NULL,
  outing_area TEXT DEFAULT NULL,
  last_decay_at INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. inventory_furniture 表：盲盒家具與多圖層擺放座標
CREATE TABLE IF NOT EXISTS inventory_furniture (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  item_code TEXT NOT NULL,
  theme_category TEXT NOT NULL,
  rarity TEXT NOT NULL,
  is_placed INTEGER NOT NULL DEFAULT 0,
  pos_x REAL NOT NULL DEFAULT 50,
  pos_y REAL NOT NULL DEFAULT 68,
  layer_z INTEGER NOT NULL DEFAULT 2,
  income_bonus INTEGER NOT NULL DEFAULT 3,
  quantity INTEGER NOT NULL DEFAULT 1,
  UNIQUE(user_id, item_code),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. transactions_log 表：防重複領獎憑證唯一帳本（IAP / AdMob SSV / 步數里程碑）
CREATE TABLE IF NOT EXISTS transactions_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  tx_id TEXT NOT NULL UNIQUE,
  tx_type TEXT NOT NULL,
  product_id TEXT NOT NULL,
  reward_payload TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. stray_cats_dex 表：家具共鳴引出之稀有流浪貓圖鑑與信物
CREATE TABLE IF NOT EXISTS stray_cats_dex (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  stray_code TEXT NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1,
  memento_unlocked INTEGER NOT NULL DEFAULT 0,
  last_visited_at INTEGER NOT NULL,
  UNIQUE(user_id, stray_code),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. comic_diaries 表：自動生成 2D 漫畫日記與貼紙裝飾
CREATE TABLE IF NOT EXISTS comic_diaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  template_code TEXT NOT NULL,
  furniture_code TEXT DEFAULT NULL,
  caption_zh TEXT NOT NULL,
  stickers_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 7. contest_entries 表：每週主題裝修選美投稿快照
CREATE TABLE IF NOT EXISTS contest_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  week_key TEXT NOT NULL,
  theme_code TEXT NOT NULL,
  room_snapshot_json TEXT NOT NULL,
  votes_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, week_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 8. contest_votes 表：每週選美二選一投票防刷票紀錄
CREATE TABLE IF NOT EXISTS contest_votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voter_id TEXT NOT NULL,
  week_key TEXT NOT NULL,
  matchup_key TEXT NOT NULL,
  entry_id INTEGER NOT NULL,
  hk_date TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(voter_id, week_key, matchup_key),
  FOREIGN KEY (voter_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 9. shared_nests 表：情侶／閨蜜雙人合養小窩
CREATE TABLE IF NOT EXISTS shared_nests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair_code TEXT NOT NULL UNIQUE,
  user_a_id TEXT NOT NULL,
  user_b_id TEXT DEFAULT NULL,
  intimacy_points INTEGER NOT NULL DEFAULT 0,
  room_layout_json TEXT NOT NULL DEFAULT '[]',
  last_care_date_a TEXT NOT NULL DEFAULT '',
  last_care_date_b TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_invite ON users(invite_code);
CREATE INDEX IF NOT EXISTS idx_furniture_user_placed ON inventory_furniture(user_id, is_placed);
CREATE INDEX IF NOT EXISTS idx_tx_user ON transactions_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diaries_user ON comic_diaries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contest_week_votes ON contest_entries(week_key, votes_count DESC);
CREATE INDEX IF NOT EXISTS idx_contest_votes_daily ON contest_votes(voter_id, hk_date);
CREATE INDEX IF NOT EXISTS idx_shared_nests_users ON shared_nests(user_a_id, user_b_id);
