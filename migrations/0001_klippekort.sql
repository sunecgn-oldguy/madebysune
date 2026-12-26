-- Klippekortet: første version af databasen.
-- Kør én gang i Cloudflare: D1 → klippekort → Console → indsæt alt → Execute.
-- "IF NOT EXISTS" gør, at det ikke går galt, hvis den køres to gange.

-- Ét kort = én række. De to nøgler er de hemmelige links.
CREATE TABLE IF NOT EXISTS cards (
  id          TEXT PRIMARY KEY,
  giver_key   TEXT NOT NULL UNIQUE,   -- link til den, der giver kortet
  taker_key   TEXT NOT NULL UNIQUE,   -- link til den, der får kortet
  title       TEXT NOT NULL,
  total       INTEGER NOT NULL CHECK (total BETWEEN 1 AND 50),
  giver_name  TEXT NOT NULL,
  taker_name  TEXT NOT NULL,
  cal_name    TEXT NOT NULL DEFAULT 'Aftale',
  created_at  INTEGER NOT NULL,       -- millisekunder siden 1970 (Date.now())
  last_used   INTEGER NOT NULL        -- bruges til at slette glemte kort efter et år
);

-- Én aftale = én række, der hører til et kort.
CREATE TABLE IF NOT EXISTS bookings (
  id          TEXT PRIMARY KEY,
  card_id     TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  start       TEXT NOT NULL,          -- lokal tid, fx '2026-12-28T21:00'
  note        TEXT NOT NULL DEFAULT '',
  who         TEXT NOT NULL CHECK (who IN ('giver', 'taker')),   -- hvem foreslog
  status      TEXT NOT NULL CHECK (status IN ('pending', 'ok', 'no', 'used', 'cancelled')),
  rev         INTEGER NOT NULL DEFAULT 0,   -- tæller op ved hver ændring
  updated_at  INTEGER NOT NULL
);

-- Indeks = en "register" bagerst i bogen, så opslag går hurtigt.
CREATE INDEX IF NOT EXISTS bookings_by_card ON bookings (card_id, start);
CREATE INDEX IF NOT EXISTS cards_by_last_used ON cards (last_used);
