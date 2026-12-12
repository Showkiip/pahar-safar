import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acceptsOffers,
  canAcceptOffers,
  hasContactDetails,
  offersLeftToday,
  pakistanDayStart,
  requestBlock,
  parseWholeNumber,
  requestExpiry,
  requestKindsFor,
  TOUR_OPEN_HOURS,
  tripDays,
  tripStartsAt,
  requestState,
  typicalRange,
} from "./trip-requests";

test("a request stays open 72 hours when the trip is far away", () => {
  const now = new Date("2027-05-01T10:00:00Z");
  assert.equal(requestExpiry("2027-06-01", now).toISOString(), "2027-05-04T10:00:00.000Z");
});

test("a request closes when the trip day starts in Pakistan", () => {
  const now = new Date("2027-05-01T10:00:00Z");
  // Midnight on 2 May in Pakistan is 19:00 UTC on 1 May.
  assert.equal(requestExpiry("2027-05-02", now).toISOString(), "2027-05-01T19:00:00.000Z");
});

test("expired and finished requests do not take offers", () => {
  const now = new Date("2027-05-01T10:00:00Z");
  const later = new Date("2027-05-02T00:00:00Z");
  const earlier = new Date("2027-04-30T00:00:00Z");
  assert.equal(acceptsOffers({ status: "OPEN", expiresAt: later }, now), true);
  assert.equal(acceptsOffers({ status: "OPEN", expiresAt: earlier }, now), false);
  assert.equal(acceptsOffers({ status: "BOOKED", expiresAt: later }, now), false);
  assert.equal(requestState({ status: "OPEN", expiresAt: earlier }, now), "EXPIRED");
  assert.equal(requestState({ status: "CLOSED", expiresAt: later }, now), "CLOSED");
});

test("offers can be accepted after the deadline, until the trip starts", () => {
  const start = new Date("2027-05-03T00:00:00Z");
  assert.equal(canAcceptOffers({ status: "OPEN", startDate: start }, new Date("2027-05-02T18:59:00Z")), true);
  assert.equal(canAcceptOffers({ status: "OPEN", startDate: start }, new Date("2027-05-02T19:00:00Z")), false);
  assert.equal(canAcceptOffers({ status: "BOOKED", startDate: start }, new Date("2027-05-01T00:00:00Z")), false);
});

test("finds phone numbers, emails and chat links in offer notes", () => {
  for (const text of [
    "Call me on 0300 1234567",
    "+92 300-123-4567 anytime",
    "923001234567",
    "WhatsApp 03001234567",
    "mail ali@example.com",
    "https://wa.me/923001234567",
    "ping me at t.me/ali_jeeps",
  ]) {
    assert.equal(hasContactDetails(text), true, text);
  }
});

test("does not flag ordinary prices, dates and counts", () => {
  for (const text of [
    "Land Cruiser 2019, fuel included, 3 days for Rs 45,000",
    "Pickup at 9:30 from Skardu airport, 4 people, 2 bags each",
    "Price 25000 30000 depending on route",
    "We drive 120 km to Deosai on 12-06-2027",
  ]) {
    assert.equal(hasContactDetails(text), false, text);
  }
});

test("whole numbers accept commas and reject anything else", () => {
  assert.equal(parseWholeNumber("25,000"), 25000);
  assert.equal(parseWholeNumber(" 800 "), 800);
  assert.equal(parseWholeNumber("12.5"), null);
  assert.equal(parseWholeNumber("-3"), null);
  assert.equal(parseWholeNumber(""), null);
  assert.equal(parseWholeNumber(null), null);
});

test("typical range uses the middle half of prices, times the trip length", () => {
  assert.deepEqual(typicalRange([10000, 12000, 15000, 20000, 40000], 2), { low: 24000, high: 40000 });
  assert.equal(typicalRange([10000], 2), null);
  assert.equal(typicalRange([10000, 12000], 0), null);
});

test("vendors answer the request types that fit their business", () => {
  assert.deepEqual(requestKindsFor("HOTEL"), ["STAY"]);
  assert.ok(requestKindsFor("TOUR_OPERATOR").includes("TOUR_PACKAGE"));
  assert.ok(requestKindsFor("GUIDE").includes("TOUR_PACKAGE"));
  assert.ok(!requestKindsFor("DRIVER").includes("TOUR_PACKAGE"));
  assert.ok(!requestKindsFor("HOTEL").includes("TOUR_PACKAGE"));
  assert.deepEqual(requestKindsFor(null), []);
});

test("tripDays counts the first and last day", () => {
  assert.equal(tripDays("2027-06-01", "2027-06-01"), 1);
  assert.equal(tripDays("2027-06-01", "2027-06-06"), 6);
  assert.equal(tripDays("2027-06-06", "2027-06-01"), -4);
});

test("complete tours stay open longer but never past the start of the trip", () => {
  const now = new Date("2027-01-01T06:00:00Z");
  assert.equal(requestExpiry("2027-02-01", now, TOUR_OPEN_HOURS).getTime(), now.getTime() + TOUR_OPEN_HOURS * 3_600_000);
  assert.equal(requestExpiry("2027-01-03", now, TOUR_OPEN_HOURS).getTime(), tripStartsAt("2027-01-03").getTime());
});

test("daily limits reset at midnight in Pakistan, not UTC", () => {
  // 23:30 in Karachi on 1 June is 18:30 UTC; the day started 19:00 UTC on 31 May.
  assert.equal(pakistanDayStart(new Date("2027-06-01T18:30:00Z")).toISOString(), "2027-05-31T19:00:00.000Z");
  // 00:30 in Karachi on 2 June is 19:30 UTC on 1 June: a new day has begun.
  assert.equal(pakistanDayStart(new Date("2027-06-01T19:30:00Z")).toISOString(), "2027-06-01T19:00:00.000Z");
});

test("tourists get one open request until their identity check is approved", () => {
  assert.deepEqual(requestBlock({ open: 1, today: 1 }, "PENDING"), { reason: "unverified", limit: 1 });
  assert.deepEqual(requestBlock({ open: 1, today: 1 }, null), { reason: "unverified", limit: 1 });
  assert.equal(requestBlock({ open: 0, today: 0 }, "PENDING"), null);
  assert.equal(requestBlock({ open: 2, today: 2 }, "APPROVED"), null);
  assert.deepEqual(requestBlock({ open: 3, today: 3 }, "APPROVED"), { reason: "open", limit: 3 });
});

test("closing and reposting stops at five new requests a day", () => {
  assert.equal(requestBlock({ open: 0, today: 4 }, "APPROVED"), null);
  assert.deepEqual(requestBlock({ open: 0, today: 5 }, "APPROVED"), { reason: "daily", limit: 5 });
});

test("daily new offers depend on the vendor's level", () => {
  assert.equal(offersLeftToday("NEW", 0), 10);
  assert.equal(offersLeftToday("NEW", 10), 0);
  assert.equal(offersLeftToday("NEW", 12), 0);
  assert.equal(offersLeftToday("VERIFIED", 10), 20);
  assert.equal(offersLeftToday("TOP_RATED", 500), null);
});
