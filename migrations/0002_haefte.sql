-- Klippekortet: hæfter. Et hæfte samler alle kort mellem to personer (side 'a' og side 'b'),
-- så et link på hjemmeskærmen viser ALLE jeres kort, også nye, uden nye links.
-- Fjerner også postkasse-tabellerne fra et forsøg, der blev droppet.
-- Kør ÉN gang i Cloudflare: D1 → klippekort → Console. Brug ÉN-LINJES-udgaven nederst.
-- (ALTER TABLE fejler, hvis den køres to gange: "duplicate column". Det er ufarligt.)

DROP TABLE IF EXISTS inbox_cards;
DROP TABLE IF EXISTS push_subs;
DROP TABLE IF EXISTS inboxes;

CREATE TABLE IF NOT EXISTS booklets (
  id          TEXT PRIMARY KEY,
  a_name      TEXT NOT NULL,          -- den, der lavede det første kort
  b_name      TEXT NOT NULL,          -- den, det første kort blev givet til
  created_at  INTEGER NOT NULL,
  last_used   INTEGER NOT NULL        -- hæfter, ingen har rørt i et år, slettes
);

ALTER TABLE cards ADD COLUMN booklet_id TEXT REFERENCES booklets(id);
ALTER TABLE cards ADD COLUMN giver_side TEXT NOT NULL DEFAULT 'a';   -- hvilken side gav kortet
ALTER TABLE cards ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;      -- 1 = slettet (nøglerne virker stadig til hæftet)

-- Eksisterende kort får hvert sit hæfte (med samme id som kortet).
INSERT OR IGNORE INTO booklets (id, a_name, b_name, created_at, last_used)
  SELECT id, giver_name, taker_name, created_at, last_used FROM cards WHERE booklet_id IS NULL;
UPDATE cards SET booklet_id = id WHERE booklet_id IS NULL;

CREATE INDEX IF NOT EXISTS cards_by_booklet ON cards (booklet_id);
CREATE INDEX IF NOT EXISTS booklets_by_last_used ON booklets (last_used);

-- ÉN-LINJES-UDGAVE til Console:
-- DROP TABLE IF EXISTS inbox_cards; DROP TABLE IF EXISTS push_subs; DROP TABLE IF EXISTS inboxes; CREATE TABLE IF NOT EXISTS booklets (id TEXT PRIMARY KEY, a_name TEXT NOT NULL, b_name TEXT NOT NULL, created_at INTEGER NOT NULL, last_used INTEGER NOT NULL); ALTER TABLE cards ADD COLUMN booklet_id TEXT REFERENCES booklets(id); ALTER TABLE cards ADD COLUMN giver_side TEXT NOT NULL DEFAULT 'a'; ALTER TABLE cards ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0; INSERT OR IGNORE INTO booklets (id, a_name, b_name, created_at, last_used) SELECT id, giver_name, taker_name, created_at, last_used FROM cards WHERE booklet_id IS NULL; UPDATE cards SET booklet_id = id WHERE booklet_id IS NULL; CREATE INDEX IF NOT EXISTS cards_by_booklet ON cards (booklet_id); CREATE INDEX IF NOT EXISTS booklets_by_last_used ON booklets (last_used);
