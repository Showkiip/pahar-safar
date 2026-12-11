-- AlterTable. Older cancellations get the best time on record.
ALTER TABLE `Booking` ADD COLUMN `cancelledAt` DATETIME(3) NULL;
UPDATE `Booking` SET `cancelledAt` = COALESCE(`respondedAt`, `createdAt`) WHERE `status` = 'CANCELLED';
