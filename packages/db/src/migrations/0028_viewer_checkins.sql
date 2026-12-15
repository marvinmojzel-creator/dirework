CREATE TABLE `badge_catalog` (
	`channel` text PRIMARY KEY NOT NULL,
	`refreshed` integer NOT NULL,
	`images` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `checkin_slot` (
	`twitch_id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`badges` text NOT NULL,
	`starts` integer NOT NULL,
	`ends` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `checkin_slot_ends_idx` ON `checkin_slot` (`ends`);--> statement-breakpoint
CREATE TABLE `viewer_checkin` (
	`twitch_id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`previous` text,
	`streak` integer NOT NULL,
	`visits` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `viewer_checkin_day_idx` ON `viewer_checkin` (`day`);--> statement-breakpoint
CREATE TABLE `viewer_task_day` (
	`twitch_id` text NOT NULL,
	`day` text NOT NULL,
	`done` integer NOT NULL,
	PRIMARY KEY(`twitch_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `viewer_task_day_idx` ON `viewer_task_day` (`day`);