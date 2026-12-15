CREATE TABLE `viewer_session` (
	`twitch_id` text PRIMARY KEY NOT NULL,
	`joined` integer DEFAULT false NOT NULL,
	`badges` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
ALTER TABLE `checkin_slot` ADD `kind` text DEFAULT 'view' NOT NULL;