-- Opt-in case files share the lifetime and access checks of the invitation.
ALTER TABLE rooms ADD COLUMN yellow TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN reading TEXT;
