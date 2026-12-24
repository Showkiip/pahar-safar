-- CreateTable
CREATE TABLE `ContactBlock` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `place` ENUM('LISTING', 'BOOKING', 'TRIP_REQUEST', 'OFFER', 'QUESTION', 'ANSWER', 'CHAT') NOT NULL,
    `kind` ENUM('PHONE', 'EMAIL', 'LINK') NOT NULL,
    `found` VARCHAR(120) NOT NULL,
    `excerpt` VARCHAR(500) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ContactBlock_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ContactBlock` ADD CONSTRAINT `ContactBlock_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

