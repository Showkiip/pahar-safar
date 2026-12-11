-- Complete-tour requests, questions on requests, and hidden custom listings for
-- offers sent without a listing.

-- AlterTable
ALTER TABLE `Listing` MODIFY `status` ENUM('DRAFT', 'PENDING', 'LIVE', 'CUSTOM') NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE `Offer` ADD COLUMN `itinerary` TEXT NULL;

-- AlterTable: MySQL cannot give a JSON column a plain default, so fill existing rows
-- first and then make the columns required.
ALTER TABLE `TripRequest` ADD COLUMN `places` JSON NULL,
    ADD COLUMN `services` JSON NULL,
    ADD COLUMN `stayLevel` ENUM('BUDGET', 'STANDARD', 'COMFORT', 'LUXURY') NULL;
UPDATE `TripRequest` SET `places` = JSON_ARRAY(), `services` = JSON_ARRAY();
ALTER TABLE `TripRequest` MODIFY `places` JSON NOT NULL,
    MODIFY `services` JSON NOT NULL;

-- CreateTable
CREATE TABLE `RequestQuestion` (
    `id` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NOT NULL,
    `vendorId` VARCHAR(191) NOT NULL,
    `question` TEXT NOT NULL,
    `answer` TEXT NULL,
    `answeredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `RequestQuestion_requestId_createdAt_idx`(`requestId`, `createdAt`),
    INDEX `RequestQuestion_vendorId_idx`(`vendorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RequestQuestion` ADD CONSTRAINT `RequestQuestion_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `TripRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RequestQuestion` ADD CONSTRAINT `RequestQuestion_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Complete tours are filed under the tour package category. It stays inactive, so it
-- does not appear in search or the listing wizard. db:setup also creates it.
INSERT IGNORE INTO `Category` (`id`, `key`, `slug`, `active`) VALUES ('category_tour_package', 'TOUR_PACKAGE', 'tour-packages', false);
