CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`token_hash` text NOT NULL,
	`venue_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`revoked_at` integer,
	`created_by` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `bar`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_key` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE INDEX `invitations_email_idx` ON `invitations` (`email`);--> statement-breakpoint
CREATE INDEX `invitations_venue_idx` ON `invitations` (`venue_id`);--> statement-breakpoint
CREATE TABLE `legal_docs` (
	`slug` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`price_cents` integer DEFAULT 0 NOT NULL,
	`period` text DEFAULT 'month' NOT NULL,
	`max_items` integer DEFAULT 0 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `platform_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscription_events` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`from_status` text DEFAULT '' NOT NULL,
	`to_status` text NOT NULL,
	`reason` text DEFAULT '' NOT NULL,
	`actor_user_id` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `subscription_events_venue_idx` ON `subscription_events` (`venue_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `venue_members` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text DEFAULT 'owner' NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `bar`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `venue_members_user_key` ON `venue_members` (`user_id`);--> statement-breakpoint
CREATE INDEX `venue_members_venue_idx` ON `venue_members` (`venue_id`);--> statement-breakpoint
ALTER TABLE `bar` ADD `slug` text;--> statement-breakpoint
ALTER TABLE `bar` ADD `status` text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `plan_id` text;--> statement-breakpoint
ALTER TABLE `bar` ADD `grace_days` integer;--> statement-breakpoint
ALTER TABLE `bar` ADD `status_since` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `created_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `bar_slug_key` ON `bar` (`slug`);--> statement-breakpoint
CREATE INDEX `bar_status_idx` ON `bar` (`status`);--> statement-breakpoint
ALTER TABLE `categories` ADD `venue_id` text DEFAULT 'bar' NOT NULL;--> statement-breakpoint
CREATE INDEX `categories_venue_idx` ON `categories` (`venue_id`,`position`);--> statement-breakpoint
ALTER TABLE `items` ADD `venue_id` text DEFAULT 'bar' NOT NULL;--> statement-breakpoint
CREATE INDEX `items_venue_idx` ON `items` (`venue_id`);--> statement-breakpoint
ALTER TABLE `translations` ADD `venue_id` text DEFAULT 'bar' NOT NULL;--> statement-breakpoint
CREATE INDEX `translations_venue_idx` ON `translations` (`venue_id`,`lang`);--> statement-breakpoint
ALTER TABLE `visit_stats` ADD `venue_id` text DEFAULT 'bar' NOT NULL;--> statement-breakpoint
CREATE INDEX `visit_stats_venue_idx` ON `visit_stats` (`venue_id`,`day`);