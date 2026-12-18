-- A circuit lives and expires with its private room.
ALTER TABLE rooms ADD COLUMN circuit TEXT;
