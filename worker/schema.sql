-- Lost fights kept for the ?losses page (see src/index.js). Apply with:
--   npx wrangler d1 execute crypt-skirmish-losses --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS losses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,          -- when it arrived, in ms since 1970
  room TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  tier INTEGER NOT NULL,
  mode TEXT NOT NULL,           -- campaign, daily or weekly
  rounds INTEGER NOT NULL,
  code TEXT NOT NULL            -- the fight, as a #watch= link carries it
);
CREATE INDEX IF NOT EXISTS losses_at ON losses (at);
CREATE INDEX IF NOT EXISTS losses_room ON losses (room, id);

-- Play-stats events counted per day (POST /event): one row per day, event, property and value.
-- prop '' is the event's own count; event '' the day's total (for the daily cap).
CREATE TABLE IF NOT EXISTS tallies (
  day TEXT NOT NULL,            -- YYYY-MM-DD, UTC
  event TEXT NOT NULL,
  prop TEXT NOT NULL,
  value TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (day, event, prop, value)
);

-- Daily and weekly leaderboard wins: ranked by rounds, downed heroes, and damage taken.
CREATE TABLE IF NOT EXISTS leaderboard (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  mode TEXT NOT NULL,           -- daily or weekly
  period TEXT NOT NULL,         -- YYYY-MM-DD (dayKey or Monday weekKey)
  room TEXT NOT NULL,
  name TEXT NOT NULL,           -- short player callsign (default 'Wanderer')
  rounds INTEGER NOT NULL,
  downed INTEGER NOT NULL,
  dmg_taken INTEGER NOT NULL,
  code TEXT NOT NULL            -- winning #watch= fight code
);
CREATE INDEX IF NOT EXISTS leaderboard_rank ON leaderboard (mode, period, rounds, downed, dmg_taken, id);
CREATE INDEX IF NOT EXISTS leaderboard_at ON leaderboard (at);

-- Async ghost echoes: tiles where heroes fell in a daily or weekly crypt.
CREATE TABLE IF NOT EXISTS echoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  mode TEXT NOT NULL,           -- daily or weekly
  period TEXT NOT NULL,         -- YYYY-MM-DD
  room TEXT NOT NULL,
  x INTEGER NOT NULL,
  z INTEGER NOT NULL,
  hero TEXT NOT NULL,
  round INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS echoes_period ON echoes (mode, period, id);
CREATE INDEX IF NOT EXISTS echoes_at ON echoes (at);

-- Async PvP Champion Ghost squads for Champion Trials (POST /ghost, GET /ghosts).
CREATE TABLE IF NOT EXISTS ghosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  name TEXT NOT NULL,
  level INTEGER NOT NULL,
  power INTEGER NOT NULL,
  classes_json TEXT NOT NULL,
  relics_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ghosts_power ON ghosts (power DESC, id DESC);

-- Abyssal Spire weekly floor ascension rankings (POST /spire, GET /spire-leaderboard).
CREATE TABLE IF NOT EXISTS spire_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  period TEXT NOT NULL,
  name TEXT NOT NULL,
  floor INTEGER NOT NULL,
  rounds INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS spire_rank ON spire_runs (period, floor DESC, rounds ASC, id ASC);

-- Community Dungeon Forge custom maps (POST/GET /custom-maps, /vote, /result).
CREATE TABLE IF NOT EXISTS custom_maps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  name TEXT NOT NULL,
  author TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  party_level INTEGER NOT NULL,
  weather TEXT NOT NULL,
  upvotes INTEGER NOT NULL DEFAULT 1,
  plays INTEGER NOT NULL DEFAULT 0,
  clears INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS custom_maps_top ON custom_maps (upvotes DESC, id DESC);
