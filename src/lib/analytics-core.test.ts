import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPeriod, compact, niceCountMax, niceMax, parseRange, percent, percentChange } from "./analytics-core";

test("range falls back to 30 days", () => {
  assert.equal(parseRange("90"), 90);
  assert.equal(parseRange("nope"), 30);
  assert.equal(parseRange(undefined), 30);
});

test("7 day period has 7 daily buckets ending today", () => {
  const p = buildPeriod(7, "2026-11-08");
  assert.equal(p.start, "2026-11-02");
  assert.equal(p.prevStart, "2026-10-26");
  assert.equal(p.buckets.length, 7);
  assert.equal(p.buckets[6].key, "2026-11-08");
});

test("90 day period groups weeks counting back from today", () => {
  const p = buildPeriod(90, "2026-11-08");
  assert.equal(p.buckets.length, 13);
  assert.equal(p.keyOf("2026-11-08"), "w0");
  assert.equal(p.keyOf("2026-11-02"), "w0");
  assert.equal(p.keyOf("2026-11-01"), "w1");
  assert.equal(p.buckets[12].key, "w0");
  assert.ok(p.buckets.some((b) => b.key === p.keyOf(p.start)));
});

test("12 month period uses calendar months", () => {
  const p = buildPeriod(365, "2026-11-08");
  assert.equal(p.buckets.length, 12);
  assert.equal(p.start, "2025-12-01");
  assert.equal(p.prevStart, "2024-12-01");
  assert.equal(p.buckets[11].key, "2026-11");
});

test("chart scale rounds up to a readable number", () => {
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(3), 5);
  assert.equal(niceMax(47000), 50000);
  assert.equal(niceMax(100), 100);
});

test("count scales have a whole-number midpoint", () => {
  assert.equal(niceCountMax(0), 2);
  assert.equal(niceCountMax(1), 2);
  assert.equal(niceCountMax(4), 6);
  assert.equal(niceCountMax(17), 20);
});

test("comparisons handle zero", () => {
  assert.equal(percentChange(10, 0), null);
  assert.equal(percentChange(15, 10), 50);
  assert.equal(percentChange(5, 10), -50);
  assert.equal(percent(1, 0), null);
  assert.equal(percent(1, 4), 25);
  assert.equal(compact(48000), "48k");
  assert.equal(compact(1250000), "1.3M");
});
