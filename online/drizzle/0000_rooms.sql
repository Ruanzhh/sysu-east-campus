CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  expires INTEGER NOT NULL
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX room_expiry ON rooms (expires);
--> statement-breakpoint
CREATE TABLE players (
  room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  member TEXT NOT NULL,
  seat INTEGER NOT NULL CHECK (seat BETWEEN 0 AND 5),
  nickname TEXT NOT NULL,
  pose TEXT NOT NULL,
  updated INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  PRIMARY KEY (room, member),
  UNIQUE (room, seat)
) WITHOUT ROWID;
