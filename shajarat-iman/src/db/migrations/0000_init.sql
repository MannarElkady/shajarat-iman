CREATE TABLE `anchor` (
	`prayer` text PRIMARY KEY NOT NULL,
	`cue` text NOT NULL,
	`time` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ayah_read` (
	`unit_id` text NOT NULL,
	`ayah_key` text NOT NULL,
	`read_at` integer NOT NULL,
	PRIMARY KEY(`unit_id`, `ayah_key`)
);
--> statement-breakpoint
CREATE TABLE `ayah_seen` (
	`khatma_n` integer NOT NULL,
	`ayah_key` text NOT NULL,
	`first_seen_at` integer NOT NULL,
	`source` text NOT NULL,
	PRIMARY KEY(`khatma_n`, `ayah_key`)
);
--> statement-breakpoint
CREATE TABLE `growth_seen` (
	`element_id` text PRIMARY KEY NOT NULL,
	`seen_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `khatma` (
	`n` integer PRIMARY KEY NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE TABLE `ladder_state` (
	`id` integer PRIMARY KEY NOT NULL,
	`awake` text DEFAULT '[]' NOT NULL,
	`stage` text DEFAULT 'fard' NOT NULL,
	`sunnah_unlocked` text DEFAULT '[]' NOT NULL,
	`updated_at` integer NOT NULL,
	`last_invite_at` integer
);
--> statement-breakpoint
CREATE TABLE `milestone` (
	`id` text PRIMARY KEY NOT NULL,
	`reached_at` integer NOT NULL,
	`date` text NOT NULL,
	`attached_to` text
);
--> statement-breakpoint
CREATE TABLE `pause_period` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text
);
--> statement-breakpoint
CREATE TABLE `prayer_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`prayer` text NOT NULL,
	`status` text NOT NULL,
	`source` text NOT NULL,
	`logged_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `prayer_log_date_prayer` ON `prayer_log` (`date`,`prayer`);--> statement-breakpoint
CREATE TABLE `qada_task` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`prayer` text NOT NULL,
	`created_at` integer NOT NULL,
	`done_at` integer
);
--> statement-breakpoint
CREATE TABLE `reading_position` (
	`id` integer PRIMARY KEY NOT NULL,
	`surah` integer NOT NULL,
	`ayah` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reflection` (
	`week_key` text PRIMARY KEY NOT NULL,
	`helped` text,
	`next_step` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `unit_progress` (
	`unit_id` text NOT NULL,
	`part` integer NOT NULL,
	`status` text NOT NULL,
	`available_on` text,
	`revealed_at` integer,
	PRIMARY KEY(`unit_id`, `part`)
);
