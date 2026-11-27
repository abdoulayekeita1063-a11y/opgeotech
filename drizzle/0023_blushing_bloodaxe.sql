CREATE TABLE `geotechnical_walls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`pit` varchar(128),
	`phase` varchar(128),
	`sector` varchar(128),
	`startBench` varchar(64),
	`endBench` varchar(64),
	`status` enum('Active','Monitoring','Remediated','Closed') NOT NULL DEFAULT 'Active',
	`riskLevel` enum('Low','Moderate','High','Critical') NOT NULL DEFAULT 'Low',
	`description` text,
	`geometryJson` json,
	`rockMassJson` json,
	`structuresJson` json,
	`strengthJson` json,
	`stabilityJson` json,
	`monitoringJson` json,
	`waterJson` json,
	`blastingJson` json,
	`inspectionJson` json,
	`riskScore` double,
	`completenessPct` double NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `geotechnical_walls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wall_data_links` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`wallId` int NOT NULL,
	`sourceType` varchar(64) NOT NULL,
	`sourceId` int NOT NULL,
	`label` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wall_data_links_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wall_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`wallId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` varchar(64) NOT NULL,
	`fileUrl` text,
	`fileKey` text,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wall_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wall_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`wallId` int NOT NULL,
	`versionNumber` int NOT NULL,
	`action` varchar(32) NOT NULL,
	`changeSummary` text,
	`snapshotJson` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wall_history_id` PRIMARY KEY(`id`)
);
