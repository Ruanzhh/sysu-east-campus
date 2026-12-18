ALTER TABLE players ADD COLUMN smoke INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN frag INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN armor INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN throw_seq INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN throw_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN blast_ms INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
-- Keep the existing bag format and snapshot all equipment in one trigger.
DROP TRIGGER battle_drops;
--> statement-breakpoint
CREATE TRIGGER battle_drops AFTER UPDATE OF eliminated ON players
WHEN OLD.eliminated=0 AND NEW.entered>0 AND NEW.eliminated=1
BEGIN
  UPDATE rooms SET loot=json_set(loot,'$.d'||NEW.seat,json_object(
    'x',json_extract(NEW.pose,'$[0]'),'z',json_extract(NEW.pose,'$[1]'),
    'level',coalesce(json_extract(NEW.pose,'$[5]'),0),
    'a',json_array(NEW.gear,NEW.ammo),'b',json_array(NEW.spare,NEW.spare_ammo),
    'k',json_array('kit',NEW.kits),'v',json_array('car',NEW.car_fuel),
    's',json_array('bike',NEW.scooter),'m',json_array('smoke',NEW.smoke),
    'g',json_array('frag',NEW.frag),'p',json_array('armor',NEW.armor)))
  WHERE id=NEW.room AND started=NEW.entered AND finished=0 AND json_extract(loot,'$.night') IS NULL;
  UPDATE players SET gear='hand',ammo=0,spare='hand',spare_ammo=0,kits=0,scooter=0,car_fuel=0,
    smoke=0,frag=0,armor=0
  WHERE room=NEW.room AND member=NEW.member AND EXISTS(
    SELECT 1 FROM rooms WHERE id=NEW.room AND started=NEW.entered AND json_extract(loot,'$.night') IS NULL);
END;
