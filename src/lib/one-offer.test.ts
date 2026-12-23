import assert from "node:assert/strict";
import { test } from "node:test";
import { t } from "./strings";
import { canSendOffer } from "./trip-requests";

// Sending is the only way to change an offer, so "cannot send again" also means
// "cannot edit". These are the offer states a vendor's offer can be in.
const STATES = ["ACTIVE", "ACCEPTED", "DECLINED", "WITHDRAWN"] as const;

test("a vendor can send a first offer on a trip", () => {
  assert.equal(canSendOffer(null), true);
  assert.equal(canSendOffer(undefined), true);
});

test("a vendor cannot send a second offer on the same trip", () => {
  assert.equal(canSendOffer({ status: "ACTIVE" }), false);
});

test("a sent offer cannot be edited or replaced, whatever its state", () => {
  for (const status of STATES) assert.equal(canSendOffer({ status }), false, status);
});

test("withdrawing does not allow sending again", () => {
  assert.equal(canSendOffer({ status: "WITHDRAWN" }), false);
});

test("a waiting offer is shown to the vendor as sent", () => {
  assert.equal(t.requests.offerStatus.ACTIVE, "Offer sent");
  assert.match(t.requests.errors.alreadySent, /one offer per trip/);
});
