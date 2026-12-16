ALTER TABLE players ADD COLUMN fight TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN strike_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN strike_pose TEXT;
