CREATE TABLE IF NOT EXISTS replay_access (
  room TEXT PRIMARY KEY, member TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS replay_rates (
  scope TEXT PRIMARY KEY, uses INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS replay_files (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, started INTEGER NOT NULL,
  bytes INTEGER NOT NULL, parts INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS replay_expiry ON replay_files(started);
CREATE TABLE IF NOT EXISTS replay_storage (
  id INTEGER PRIMARY KEY, bytes INTEGER NOT NULL CHECK(bytes >= 0)
);
INSERT OR IGNORE INTO replay_storage VALUES(1,0);
CREATE TRIGGER IF NOT EXISTS replay_new AFTER INSERT ON replay_files BEGIN
  UPDATE replay_storage SET bytes=bytes+NEW.bytes WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS replay_extend AFTER UPDATE OF bytes ON replay_files BEGIN
  UPDATE replay_storage SET bytes=bytes+NEW.bytes-OLD.bytes WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS replay_remove AFTER DELETE ON replay_files BEGIN
  UPDATE replay_storage SET bytes=bytes-OLD.bytes WHERE id=1;
END;
