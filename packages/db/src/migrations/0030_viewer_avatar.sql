ALTER TABLE `viewer_session` ADD `avatar` text;--> statement-breakpoint
ALTER TABLE `viewer_session` ADD `avatar_until` integer DEFAULT 0 NOT NULL;