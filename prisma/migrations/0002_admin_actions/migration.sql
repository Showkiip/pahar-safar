-- AlterTable
ALTER TABLE `Booking` ADD COLUMN `cancelReason` TEXT NULL,
    MODIFY `cancelledBy` ENUM('TOURIST', 'VENDOR', 'ADMIN') NULL;

-- AlterTable
ALTER TABLE `User` ADD COLUMN `suspendedAt` DATETIME(3) NULL,
    ADD COLUMN `suspendedReason` TEXT NULL;

