-- AlterTable
ALTER TABLE `Conversation` MODIFY `kind` ENUM('BOOKING', 'OFFER', 'TEAM', 'REQUEST') NOT NULL;
