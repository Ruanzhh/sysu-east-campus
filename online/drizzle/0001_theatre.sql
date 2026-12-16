-- One monotone set of finished theatre actions per six-hour invitation.
-- No journal text, event stream or per-puzzle answers stored.
ALTER TABLE rooms ADD COLUMN theatre INTEGER NOT NULL DEFAULT 0;
