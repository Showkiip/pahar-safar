-- The vendor marks a trip done; the traveller confirms it (or it completes on its own).
ALTER TABLE `Booking` ADD COLUMN `vendorDoneAt` DATETIME(3) NULL;
