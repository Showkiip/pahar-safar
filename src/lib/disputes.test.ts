import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { reviewBlock, shouldAutoComplete } from "./booking-done";
import {
  bookingAfterResolution,
  canReportProblem,
  canResolve,
  DISPUTE_REASON_MAX,
  DISPUTE_REASON_MIN,
  parseOutcome,
  reportReasonError,
  RESOLUTION_NOTE_MIN,
  resolutionNoteError,
} from "./disputes";
import { can } from "./permissions";

const DAY = 24 * 60 * 60 * 1000;
const MARKED_DONE = new Date("2027-01-06T10:00:00Z");

// A fake clock that starts when the vendor marks the trip done, and moves only when a
// test ticks it forward.
beforeEach(() => mock.timers.enable({ apis: ["Date"], now: MARKED_DONE }));
afterEach(() => mock.timers.reset());

const markedDone = () => ({ status: "CONFIRMED", vendorDoneAt: MARKED_DONE });
const reported = () => ({ status: "DISPUTED", vendorDoneAt: MARKED_DONE });

test("the traveller can report a problem once the vendor marks the trip done, until it completes", () => {
  assert.equal(canReportProblem(markedDone()), true);
  mock.timers.tick(3 * DAY);
  assert.equal(canReportProblem(markedDone()), true);
  mock.timers.tick(4 * DAY - 1);
  assert.equal(canReportProblem(markedDone()), true, "the last moment before the 7 days are over");
});

test("it is too late to report once the 7 days are over", () => {
  mock.timers.tick(7 * DAY);
  assert.equal(canReportProblem(markedDone()), false);
});

test("a problem can only be reported on a trip the vendor marked done", () => {
  assert.equal(canReportProblem({ status: "CONFIRMED", vendorDoneAt: null }), false, "not marked done yet");
  assert.equal(canReportProblem({ status: "REQUESTED", vendorDoneAt: null }), false);
  assert.equal(canReportProblem({ status: "COMPLETED", vendorDoneAt: MARKED_DONE }), false, "already completed");
  assert.equal(canReportProblem({ status: "CANCELLED", vendorDoneAt: MARKED_DONE }), false);
  assert.equal(canReportProblem(reported()), false, "only one report per trip");
});

test("auto-complete skips a reported trip, however long it waits", () => {
  mock.timers.tick(8 * DAY);
  assert.equal(shouldAutoComplete(markedDone()), true, "the same trip without a report would complete");
  assert.equal(shouldAutoComplete(reported()), false);
  mock.timers.tick(365 * DAY);
  assert.equal(shouldAutoComplete(reported()), false);
});

test("a report needs a reason of reasonable length", () => {
  assert.equal(reportReasonError(""), true);
  assert.equal(reportReasonError("bad".padEnd(DISPUTE_REASON_MIN - 1, ".")), true);
  assert.equal(reportReasonError(`   ${"x".repeat(DISPUTE_REASON_MIN - 1)}   `), true, "spaces do not count");
  assert.equal(reportReasonError("The jeep never came on day 2 and we lost the Deosai trip."), false);
  assert.equal(reportReasonError("x".repeat(DISPUTE_REASON_MAX)), false);
  assert.equal(reportReasonError("x".repeat(DISPUTE_REASON_MAX + 1)), true);
});

test("staff resolve with a note, as completed or cancelled only", () => {
  assert.equal(resolutionNoteError("ok"), true);
  assert.equal(resolutionNoteError("x".repeat(RESOLUTION_NOTE_MIN)), false);
  assert.equal(parseOutcome("COMPLETED"), "COMPLETED");
  assert.equal(parseOutcome("CANCELLED"), "CANCELLED");
  assert.equal(parseOutcome("REQUESTED"), null);
  assert.equal(parseOutcome(undefined), null);
});

test("a dispute is resolved once, while the booking is in dispute", () => {
  assert.equal(canResolve({ outcome: null, bookingStatus: "DISPUTED" }), true);
  assert.equal(canResolve({ outcome: "COMPLETED", bookingStatus: "COMPLETED" }), false, "already resolved");
  assert.equal(canResolve({ outcome: null, bookingStatus: "CANCELLED" }), false, "the booking moved on");
});

test("resolving moves the booking to completed, or cancelled by Pahar Safar with the note", () => {
  const now = new Date();
  assert.deepEqual(bookingAfterResolution("COMPLETED", "Checked the chat.", now), { status: "COMPLETED" });
  assert.deepEqual(bookingAfterResolution("CANCELLED", "The vendor did not show up.", now), {
    status: "CANCELLED",
    cancelledBy: "ADMIN",
    cancelReason: "The vendor did not show up.",
    cancelledAt: now,
  });
});

test("after a dispute is resolved as completed the traveller can review; not while it is open", () => {
  const traveller = "tourist-1";
  assert.equal(reviewBlock({ touristId: traveller, status: "DISPUTED", hasReview: false }, traveller), "notCompleted");
  const after = bookingAfterResolution("COMPLETED", "Checked the chat.").status;
  assert.equal(reviewBlock({ touristId: traveller, status: after, hasReview: false }, traveller), null);
  const cancelled = bookingAfterResolution("CANCELLED", "Refunded by the vendor.").status;
  assert.equal(reviewBlock({ touristId: traveller, status: cancelled, hasReview: false }, traveller), "notCompleted");
});

test("only staff can handle disputes", () => {
  assert.equal(can("ADMIN", "disputes.manage"), true);
  assert.equal(can("MODERATOR", "disputes.manage"), true);
  assert.equal(can("VENDOR", "disputes.manage"), false);
  assert.equal(can("TOURIST", "disputes.manage"), false);
  assert.equal(can(null, "disputes.manage"), false);
});
