ALTER TABLE rooms ADD COLUMN loot TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN health INTEGER NOT NULL DEFAULT 100;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN wounds INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN gear TEXT NOT NULL DEFAULT 'hand';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN scooter INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN kits INTEGER NOT NULL DEFAULT 0;
