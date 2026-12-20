-- Keep the invitation, roster and ownership on rooms. Only per-game state
-- belongs here. A round number is also a millisecond clock origin.
CREATE TABLE matches (
  room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  mode INTEGER NOT NULL CHECK (mode BETWEEN 1 AND 3),
  started INTEGER NOT NULL,
  captain TEXT NOT NULL,
  paused_at INTEGER NOT NULL DEFAULT 0,
  paused_ms INTEGER NOT NULL DEFAULT 0,
  finished INTEGER NOT NULL DEFAULT 0,
  winner TEXT,
  loot TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (room, mode),
  UNIQUE (room, started)
) WITHOUT ROWID;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN signup INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN football TEXT;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN basketball TEXT;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN item_race TEXT;
--> statement-breakpoint
INSERT INTO matches(room, mode, started, captain, paused_at, paused_ms, finished, winner, loot)
SELECT id, CASE WHEN json_extract(loot,'$.shift') THEN 3 WHEN json_extract(loot,'$.night') THEN 2 ELSE 1 END,
       started, owner, paused_at, paused_ms, finished, winner, loot
FROM rooms WHERE started>0;
--> statement-breakpoint
UPDATE rooms SET football=duel, duel=NULL WHERE json_extract(duel,'$.sport')='football';
--> statement-breakpoint
UPDATE rooms SET basketball=duel, duel=NULL WHERE json_extract(duel,'$.sport')='basketball';
--> statement-breakpoint
UPDATE rooms SET item_race=circuit, circuit=NULL WHERE json_extract(circuit,'$.mode')='items';
--> statement-breakpoint
DROP TRIGGER battle_drops;
--> statement-breakpoint
CREATE TRIGGER battle_drops AFTER UPDATE OF eliminated ON players
WHEN OLD.eliminated=0 AND NEW.entered>0 AND NEW.eliminated=1
BEGIN
  UPDATE matches SET loot=json_set(loot,'$.d'||NEW.seat,json_object(
    'x',json_extract(NEW.pose,'$[0]'),'z',json_extract(NEW.pose,'$[1]'),
    'level',coalesce(json_extract(NEW.pose,'$[5]'),0),
    'a',json_array(NEW.gear,NEW.ammo,NEW.reserve),'b',json_array(NEW.spare,NEW.spare_ammo,NEW.spare_reserve),
    'k',json_array('kit',NEW.kits),'v',json_array('car',NEW.car_fuel),
    's',json_array('bike',NEW.scooter),'m',json_array('smoke',NEW.smoke),
    'g',json_array('frag',NEW.frag),'p',json_array('armor',NEW.armor)))
  WHERE room=NEW.room AND started=NEW.entered AND finished=0 AND mode=1;
  UPDATE players SET gear='hand',ammo=0,spare='hand',spare_ammo=0,reserve=0,spare_reserve=0,reload_until=0,kits=0,scooter=0,car_fuel=0,
    smoke=0,frag=0,armor=0
  WHERE room=NEW.room AND member=NEW.member AND EXISTS(
    SELECT 1 FROM matches WHERE room=NEW.room AND started=NEW.entered AND mode=1);
END;
