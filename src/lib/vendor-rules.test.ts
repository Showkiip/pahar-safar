import assert from "node:assert/strict";
import { test } from "node:test";
import { cancelStanding, isWorse, listingAllowance, photoLimit } from "./vendor-rules";

test("standing follows the number of recent cancellations", () => {
  assert.equal(cancelStanding(0, 0), "GOOD");
  assert.equal(cancelStanding(1, 2), "WARNING");
  assert.equal(cancelStanding(2, 3), "FINAL_WARNING");
  assert.equal(cancelStanding(3, 40), "RESTRICTED");
  assert.equal(cancelStanding(5, 100), "UNDER_REVIEW");
});

test("the rate only counts once there are enough bookings", () => {
  // One of two is 50%, but two bookings are too few to judge by rate.
  assert.equal(cancelStanding(1, 2), "WARNING");
  // One of five is exactly 20%, which is not above the line.
  assert.equal(cancelStanding(1, 5), "WARNING");
  // Two of eight is 25%: restricted although it is only two cancellations.
  assert.equal(cancelStanding(2, 8), "RESTRICTED");
  // Two of six is 33%: sent for review.
  assert.equal(cancelStanding(2, 6), "UNDER_REVIEW");
});

test("isWorse only fires when standing drops", () => {
  assert.ok(isWorse("WARNING", "GOOD"));
  assert.ok(!isWorse("GOOD", "WARNING"));
  assert.ok(!isWorse("RESTRICTED", "RESTRICTED"));
});

test("new vendors get three listings, verified ten, top rated no limit", () => {
  assert.equal(listingAllowance("NEW", "GOOD", 2).ok, true);
  assert.deepEqual(listingAllowance("NEW", "GOOD", 3), { ok: false, reason: "limit", used: 3, limit: 3 });
  assert.equal(listingAllowance("VERIFIED", "GOOD", 6).ok, true);
  assert.equal(listingAllowance("VERIFIED", "GOOD", 7).ok, false);
  assert.equal(listingAllowance("TOP_RATED", "GOOD", 19).ok, true);
  assert.equal(listingAllowance("TOP_RATED", "GOOD", 20).ok, false);
});

test("restricted vendors cannot add listings but can return edited ones", () => {
  assert.deepEqual(listingAllowance("TOP_RATED", "RESTRICTED", 0), { ok: false, reason: "standing", used: 0, limit: 20 });
  assert.equal(listingAllowance("NEW", "UNDER_REVIEW", 0).ok, false);
  assert.equal(listingAllowance("NEW", "RESTRICTED", 7, true).ok, true);
  // A level drop never takes down a listing that was already published.
  assert.equal(listingAllowance("NEW", "GOOD", 12, true).ok, true);
});

test("photo limit never exceeds what the category allows", () => {
  assert.equal(photoLimit("NEW", 8), 5);
  assert.equal(photoLimit("TOP_RATED", 8), 8);
  assert.equal(photoLimit("TOP_RATED", 5), 5);
});
