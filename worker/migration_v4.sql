-- SneakyPaws v4 Migration SQL: Drop legacy v1-v3 tables (preserve app_settings!)
PRAGMA foreign_keys = OFF;
DROP TABLE IF EXISTS daily_homeworks;
DROP TABLE IF EXISTS inventory;
DROP TABLE IF EXISTS room_events;
DROP TABLE IF EXISTS guestbook;
DROP TABLE IF EXISTS park_duels;
DROP TABLE IF EXISTS playdates;
DROP TABLE IF EXISTS gift_boxes;
DROP TABLE IF EXISTS expeditions;
DROP TABLE IF EXISTS inventory_materials;
DROP TABLE IF EXISTS flea_market;
DROP TABLE IF EXISTS gang_members;
DROP TABLE IF EXISTS gangs;
DROP TABLE IF EXISTS meowgram_posts;
DROP TABLE IF EXISTS help_boosts;
DROP TABLE IF EXISTS cats;
DROP TABLE IF EXISTS players;
PRAGMA foreign_keys = ON;
