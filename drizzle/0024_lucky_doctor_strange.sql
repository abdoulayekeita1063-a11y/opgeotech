CREATE TABLE `hazard_map_signatures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`wallId` int NOT NULL,
	`role` varchar(80) NOT NULL,
	`signerName` varchar(255) NOT NULL,
	`signedAt` timestamp NOT NULL,
	`comment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hazard_map_signatures_id` PRIMARY KEY(`id`)
);
