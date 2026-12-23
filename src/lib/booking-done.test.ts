import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTO_COMPLETE_DAYS, autoCompleteAt, autoCompleteCutoff, travellerCanCancel, travellerCanConfirm, vendorCanMarkDone } from "./booking-done";

const end = new Date("2027-01-05T00:00:00Z");

test("the vendor marks a trip done once, after it ends", () => {
  assert.equal(vendorCanMarkDone({ status: "CONFIRMED", endDate: end, vendorDoneAt: null }, "2027-01-04"), false);
  assert.equal(vendorCanMarkDone({ status: "CONFIRMED", endDate: end, vendorDoneAt: null }, "2027-01-05"), true);
  assert.equal(vendorCanMarkDone({ status: "CONFIRMED", endDate: end, vendorDoneAt: new Date() }, "2027-01-06"), false);
  assert.equal(vendorCanMarkDone({ status: "COMPLETED", endDate: end, vendorDoneAt: null }, "2027-01-06"), false);
});

test("the traveller can confirm with or without the vendor, after the trip ends", () => {
  assert.equal(travellerCanConfirm({ status: "CONFIRMED", endDate: end, vendorDoneAt: null }, "2027-01-04"), false);
  assert.equal(travellerCanConfirm({ status: "CONFIRMED", endDate: end, vendorDoneAt: null }, "2027-01-05"), true);
  assert.equal(travellerCanConfirm({ status: "CANCELLED", endDate: end, vendorDoneAt: null }, "2027-01-06"), false);
});

test("a trip marked done completes on its own after the wait", () => {
  const done = new Date("2027-01-06T10:00:00Z");
  assert.equal(autoCompleteAt(done).toISOString(), `2027-01-${String(6 + AUTO_COMPLETE_DAYS).padStart(2, "0")}T10:00:00.000Z`);
  assert.ok(done < autoCompleteCutoff(autoCompleteAt(done)) === false);
  assert.ok(done <= autoCompleteCutoff(autoCompleteAt(done)));
});

test("the traveller can cancel until the vendor marks the trip done", () => {
  assert.equal(travellerCanCancel({ status: "REQUESTED", vendorDoneAt: null }), true);
  assert.equal(travellerCanCancel({ status: "CONFIRMED", vendorDoneAt: null }), true);
  // Marked done: the trip took place, so only confirm or report a problem remain.
  assert.equal(travellerCanCancel({ status: "CONFIRMED", vendorDoneAt: new Date("2027-01-06T10:00:00Z") }), false);
  for (const status of ["DISPUTED", "COMPLETED", "CANCELLED"]) {
    assert.equal(travellerCanCancel({ status, vendorDoneAt: null }), false, status);
  }
});
