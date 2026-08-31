CREATE TABLE `Classes` (
	`name` text NOT NULL,
	`lvl` text NOT NULL,
	`style` text
);
--> statement-breakpoint
CREATE TABLE `Links` (
	`source` integer NOT NULL,
	`target` integer NOT NULL,
	`type` text NOT NULL,
	`data` text
);
--> statement-breakpoint
CREATE TABLE `Nodes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`data` text,
	`tags` text,
	`class` text NOT NULL
);
