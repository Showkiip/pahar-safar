-- Finds trips the vendor marked done that are due to complete on their own.
CREATE INDEX `Booking_status_vendorDoneAt_idx` ON `Booking`(`status`, `vendorDoneAt`);
