import assert from "node:assert/strict";
import { test } from "node:test";
import { LEVEL_LIMITS, listingAllowance } from "./vendor-rules";

// Publishing checks the allowance with the listings already live or waiting.
const LIMITS = { NEW: 3, VERIFIED: 7, TOP_RATED: 20 } as const;

test("each level has its listing limit", () => {
  for (const [level, limit] of Object.entries(LIMITS)) {
    assert.equal(LEVEL_LIMITS[level as keyof typeof LIMITS].listings, limit, level);
  }
});

test("a vendor can publish up to their level's limit, and not one more", () => {
  for (const [level, limit] of Object.entries(LIMITS) as [keyof typeof LIMITS, number][]) {
    assert.equal(listingAllowance(level, "GOOD", limit - 1).ok, true, `${level} at ${limit - 1}`);
    assert.deepEqual(listingAllowance(level, "GOOD", limit), { ok: false, reason: "limit", used: limit, limit }, `${level} at ${limit}`);
    assert.equal(listingAllowance(level, "GOOD", limit + 5).ok, false, `${level} over the limit`);
  }
});

test("a listing that was live before can come back even at the limit", () => {
  assert.equal(listingAllowance("NEW", "GOOD", 3, true).ok, true);
});
