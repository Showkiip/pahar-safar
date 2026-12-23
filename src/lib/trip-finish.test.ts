import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { AUTO_COMPLETE_DAYS, reviewBlock, reviewFieldErrors, shouldAutoComplete } from "./booking-done";

const DAY = 24 * 60 * 60 * 1000;
const MARKED_DONE = new Date("2027-01-06T10:00:00Z");

// A fake clock: Date.now() and new Date() start at the moment the vendor marked the
// trip done, and time moves only when the test ticks it forward.
beforeEach(() => mock.timers.enable({ apis: ["Date"], now: MARKED_DONE }));
afterEach(() => mock.timers.reset());

const markedDone = () => ({ status: "CONFIRMED", vendorDoneAt: MARKED_DONE });

test("the wait is 7 days", () => {
  assert.equal(AUTO_COMPLETE_DAYS, 7);
});

test("a trip marked done does not complete on its own before 7 days", () => {
  assert.equal(shouldAutoComplete(markedDone()), false);
  mock.timers.tick(6 * DAY);
  assert.equal(shouldAutoComplete(markedDone()), false);
  mock.timers.tick(DAY - 1);
  assert.equal(shouldAutoComplete(markedDone()), false);
});

test("a trip marked done completes on its own after 7 days without an answer", () => {
  mock.timers.tick(7 * DAY);
  assert.equal(shouldAutoComplete(markedDone()), true);
  mock.timers.tick(30 * DAY);
  assert.equal(shouldAutoComplete(markedDone()), true);
});

test("a trip the traveller already confirmed is not completed again", () => {
  mock.timers.tick(8 * DAY);
  assert.equal(shouldAutoComplete({ status: "COMPLETED", vendorDoneAt: MARKED_DONE }), false);
});

test("a cancelled trip, or one the vendor never marked done, never completes on its own", () => {
  mock.timers.tick(60 * DAY);
  assert.equal(shouldAutoComplete({ status: "CANCELLED", vendorDoneAt: MARKED_DONE }), false);
  assert.equal(shouldAutoComplete({ status: "CONFIRMED", vendorDoneAt: null }), false);
});

const booking = (status: string, hasReview = false) => ({ touristId: "traveller", status, hasReview });

test("a review is only possible once the trip is completed", () => {
  for (const status of ["REQUESTED", "CONFIRMED", "CANCELLED"]) {
    assert.equal(reviewBlock(booking(status), "traveller"), "notCompleted", status);
  }
  assert.equal(reviewBlock(booking("COMPLETED"), "traveller"), null);
});

test("only one review per booking", () => {
  assert.equal(reviewBlock(booking("COMPLETED", true), "traveller"), "alreadyReviewed");
});

test("only the booking's traveller can review it", () => {
  assert.equal(reviewBlock(booking("COMPLETED"), "someone-else"), "notCompleted");
  assert.equal(reviewBlock(null, "traveller"), "notCompleted");
});

test("a review needs 1 to 5 stars and at least 10 characters", () => {
  assert.deepEqual(reviewFieldErrors(5, "Wonderful trip, great guide."), {});
  assert.deepEqual(reviewFieldErrors(0, "Wonderful trip."), { rating: true });
  assert.deepEqual(reviewFieldErrors(6, "Wonderful trip."), { rating: true });
  assert.deepEqual(reviewFieldErrors(4.5, "Wonderful trip."), { rating: true });
  assert.deepEqual(reviewFieldErrors(4, "  short   "), { text: true });
});
