-- AlterTable
ALTER TABLE `Event` ADD COLUMN `description` TEXT NULL;

-- CreateTable
CREATE TABLE `EventImage` (
    `eventId` INTEGER NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`eventId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `EventImage` ADD CONSTRAINT `EventImage_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `Event`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
