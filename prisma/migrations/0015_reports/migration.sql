-- CreateTable
CREATE TABLE `Report` (
    `id` VARCHAR(191) NOT NULL,
    `target` ENUM('LISTING', 'VENDOR') NOT NULL,
    `vendorId` VARCHAR(191) NOT NULL,
    `listingId` VARCHAR(191) NULL,
    `reporterId` VARCHAR(191) NOT NULL,
    `category` ENUM('SCAM', 'OFF_SITE', 'MISLEADING', 'INAPPROPRIATE', 'SAFETY', 'OTHER') NOT NULL,
    `details` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `outcome` ENUM('ACTION_TAKEN', 'NO_ACTION') NULL,
    `note` TEXT NULL,
    `resolvedById` VARCHAR(191) NULL,
    `resolvedAt` DATETIME(3) NULL,

    INDEX `Report_resolvedAt_createdAt_idx`(`resolvedAt`, `createdAt`),
    INDEX `Report_vendorId_createdAt_idx`(`vendorId`, `createdAt`),
    INDEX `Report_listingId_idx`(`listingId`),
    INDEX `Report_reporterId_createdAt_idx`(`reporterId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_listingId_fkey` FOREIGN KEY (`listingId`) REFERENCES `Listing`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_resolvedById_fkey` FOREIGN KEY (`resolvedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

