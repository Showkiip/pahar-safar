import assert from "node:assert/strict";
import { test } from "node:test";
import { checkForm, HONEYPOT_FIELD, makeStamp, MAX_AGE_MS, STAMP_FIELD } from "./form-guard";

const SECRET = "test-secret";
const form = (fields: Record<string, string>) => ({ get: (name: string) => fields[name] ?? null });

test("checkForm passes a form filled in at a human pace", () => {
  const rendered = 1_000_000;
  assert.equal(checkForm(form({ [STAMP_FIELD]: makeStamp(rendered, SECRET) }), rendered + 5_000, SECRET), null);
});

test("checkForm refuses a filled honeypot", () => {
  const fields = { [STAMP_FIELD]: makeStamp(0, SECRET), [HONEYPOT_FIELD]: "http://spam.example" };
  assert.equal(checkForm(form(fields), 10_000, SECRET), "bot");
});

test("checkForm refuses missing, forged and edited stamps", () => {
  assert.equal(checkForm(form({}), 10_000, SECRET), "bot");
  assert.equal(checkForm(form({ [STAMP_FIELD]: makeStamp(0, "other-secret") }), 10_000, SECRET), "bot");
  // Moving the time back to look older keeps the old signature, which no longer matches.
  const [, signature] = makeStamp(5_000, SECRET).split(".");
  assert.equal(checkForm(form({ [STAMP_FIELD]: `0.${signature}` }), 10_000, SECRET), "bot");
  assert.equal(checkForm(form({ [STAMP_FIELD]: "not-a-stamp" }), 10_000, SECRET), "bot");
});

test("checkForm refuses forms sent back too fast or long after the page was shown", () => {
  assert.equal(checkForm(form({ [STAMP_FIELD]: makeStamp(10_000, SECRET) }), 10_500, SECRET), "fast");
  assert.equal(checkForm(form({ [STAMP_FIELD]: makeStamp(0, SECRET) }), MAX_AGE_MS + 1, SECRET), "stale");
});
