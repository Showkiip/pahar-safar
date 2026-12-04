import assert from "node:assert/strict";
import { test } from "node:test";
import { billableUnits } from "./categories";
import { normalizeIdentifier, normalizePhone, safeCallback } from "./format";

test("normalizes Pakistani mobile formats", () => {
  for (const v of ["03001234567", "3001234567", "923001234567", "+92 300 1234567"]) {
    assert.equal(normalizePhone(v), "+923001234567");
  }
  assert.equal(normalizePhone("12345"), null);
});

test("identifier is email or phone", () => {
  assert.deepEqual(normalizeIdentifier("A@B.com"), { email: "a@b.com" });
  assert.deepEqual(normalizeIdentifier("03001234567"), { phone: "+923001234567" });
  assert.equal(normalizeIdentifier("nope"), null);
});

test("callback urls cannot leave the site", () => {
  assert.equal(safeCallback("/vendor"), "/vendor");
  assert.equal(safeCallback("//evil.com"), "/");
  assert.equal(safeCallback("https://evil.com"), "/");
  assert.equal(safeCallback("/\\evil.com"), "/");
});

test("stays bill nights, jeeps and guides bill inclusive days", () => {
  assert.equal(billableUnits("STAY", "2027-05-01", "2027-05-04"), 3);
  assert.equal(billableUnits("TRANSPORT", "2027-05-01", "2027-05-01"), 1);
  assert.equal(billableUnits("GUIDE", "2027-05-01", "2027-05-04"), 4);
});
