ALTER TABLE players ADD COLUMN spare TEXT NOT NULL DEFAULT 'hand';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN spare_ammo INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN weapon_slot INTEGER NOT NULL DEFAULT 1;
