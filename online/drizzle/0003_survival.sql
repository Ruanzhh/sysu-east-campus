ALTER TABLE rooms ADD COLUMN started INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN finished INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN winner TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN ready INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN entered INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN spawn INTEGER;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN eliminated INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN exposure INTEGER NOT NULL DEFAULT 0;
