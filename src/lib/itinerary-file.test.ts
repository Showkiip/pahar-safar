import assert from "node:assert/strict";
import { test } from "node:test";
import { asStoredItinerary, signedItineraryPath, signedItineraryUser } from "./itinerary-file";

process.env.AUTH_SECRET ||= "test-secret";

const paramsOf = (path: string) => new URL(path, "http://x").searchParams;

test("a signed plan link opens for its person until it runs out", () => {
  const now = Date.UTC(2026, 0, 1);
  const params = paramsOf(signedItineraryPath("offer1", "user1", now));
  assert.equal(signedItineraryUser("offer1", params, now + 60_000), "user1");
  assert.equal(signedItineraryUser("offer2", params, now + 60_000), null);
  assert.equal(signedItineraryUser("offer1", params, now + 2 * 3600_000), null);
  params.set("u", "user2");
  assert.equal(signedItineraryUser("offer1", params, now + 60_000), null);
});

test("only a well-formed stored plan is read", () => {
  assert.deepEqual(asStoredItinerary({ key: "a.pdf", name: "Plan.pdf", size: 10 }), { key: "a.pdf", name: "Plan.pdf", size: 10 });
  assert.equal(asStoredItinerary(null), null);
  assert.equal(asStoredItinerary({ key: "a.pdf" }), null);
});
