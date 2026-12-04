import assert from "node:assert/strict";
import { test } from "node:test";
import { qualifiesTopRated, rankScore } from "./ranking";

const base = { avgResponseMins: 60, cancellationRate: 0 };

test("a long record beats a single perfect review", () => {
  assert.ok(
    rankScore({ ...base, ratingAvg: 4.8, reviewCount: 40 }) > rankScore({ ...base, ratingAvg: 5, reviewCount: 1 }),
  );
});

test("higher rating wins at equal volume", () => {
  assert.ok(
    rankScore({ ...base, ratingAvg: 4.9, reviewCount: 10 }) > rankScore({ ...base, ratingAvg: 4.2, reviewCount: 10 }),
  );
});

test("slow responses and cancellations lower the score", () => {
  const good = rankScore({ ratingAvg: 4.5, reviewCount: 10, avgResponseMins: 30, cancellationRate: 0 });
  assert.ok(good > rankScore({ ratingAvg: 4.5, reviewCount: 10, avgResponseMins: 1400, cancellationRate: 0 }));
  assert.ok(good > rankScore({ ratingAvg: 4.5, reviewCount: 10, avgResponseMins: 30, cancellationRate: 0.5 }));
});

test("top rated needs rating, volume and reliability", () => {
  assert.equal(qualifiesTopRated(4.8, 5, 0), true);
  assert.equal(qualifiesTopRated(4.8, 4, 0), false);
  assert.equal(qualifiesTopRated(4.6, 20, 0), false);
  assert.equal(qualifiesTopRated(4.9, 20, 0.2), false);
});
