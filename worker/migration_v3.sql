-- SneakyPaws v3 Migration SQL: Viral Invites, Help Boost, 7-Day Checkin, Mystery Parcel, Admin Lock
ALTER TABLE players ADD COLUMN invited_by TEXT DEFAULT NULL;
ALTER TABLE players ADD COLUMN invite_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN invite_title TEXT DEFAULT NULL;
ALTER TABLE players ADD COLUMN login_streak INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN last_checkin_date TEXT NOT NULL DEFAULT '';
ALTER TABLE players ADD COLUMN last_parcel_date TEXT NOT NULL DEFAULT '';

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
