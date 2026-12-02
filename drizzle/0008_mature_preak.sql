CREATE TABLE `activity_log` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`actor_user_id` text DEFAULT '' NOT NULL,
	`action` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `activity_log_venue_idx` ON `activity_log` (`venue_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `email_log` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`to_email` text NOT NULL,
	`kind` text NOT NULL,
	`ref` text DEFAULT '' NOT NULL,
	`status` text NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_log_once_key` ON `email_log` (`venue_id`,`kind`,`ref`);--> statement-breakpoint
CREATE INDEX `email_log_created_idx` ON `email_log` (`created_at`);--> statement-breakpoint
CREATE INDEX `email_log_status_idx` ON `email_log` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`ref` text NOT NULL,
	`status` text NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`invoice_number` text DEFAULT '' NOT NULL,
	`hosted_url` text DEFAULT '' NOT NULL,
	`pdf_url` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payments_ref_key` ON `payments` (`ref`);--> statement-breakpoint
CREATE INDEX `payments_venue_idx` ON `payments` (`venue_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `payments_status_idx` ON `payments` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `stripe_events` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`venue_id` text PRIMARY KEY NOT NULL,
	`plan_id` text,
	`interval` text DEFAULT 'month' NOT NULL,
	`status` text DEFAULT 'incomplete' NOT NULL,
	`stripe_customer_id` text,
	`stripe_subscription_id` text,
	`trial_start` integer,
	`trial_end` integer,
	`current_period_end` integer,
	`cancel_at_period_end` integer DEFAULT false NOT NULL,
	`amount_cents` integer DEFAULT 0 NOT NULL,
	`last_payment_at` integer,
	`last_payment_cents` integer,
	`courtesy_until` integer,
	`created_at` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `bar`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscriptions_stripe_sub_key` ON `subscriptions` (`stripe_subscription_id`);--> statement-breakpoint
CREATE INDEX `subscriptions_customer_idx` ON `subscriptions` (`stripe_customer_id`);--> statement-breakpoint
CREATE INDEX `subscriptions_status_end_idx` ON `subscriptions` (`status`,`trial_end`);--> statement-breakpoint
CREATE INDEX `subscriptions_plan_idx` ON `subscriptions` (`plan_id`);--> statement-breakpoint
ALTER TABLE `bar` ADD `owner_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `owner_email` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `owner_phone` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `billing_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `billing_tax_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `billing_address` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bar` ADD `terms_accepted_at` integer;--> statement-breakpoint
ALTER TABLE `plans` ADD `description` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `price_year_cents` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `features` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `trial_enabled` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `trial_days` integer;--> statement-breakpoint
ALTER TABLE `plans` ADD `sort_order` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `platform_settings` (`key`,`value`) VALUES ('trial_days','7');
--> statement-breakpoint
UPDATE `plans` SET `description` = 'Todo lo que necesita tu bar para tener su carta digital en el móvil.', `price_year_cents` = 19000, `features` = 'Carta digital con QR propio
Alérgenos y precios por formato
Traducción automática a 5 idiomas
Importar la carta desde PDF o foto
Estadísticas de visitas
PDF de la carta para imprimir', `trial_enabled` = 1, `sort_order` = 1 WHERE `id` = 'basico';
