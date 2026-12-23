import assert from "node:assert/strict";
import { test } from "node:test";
import { open, seal } from "./secret-box";

process.env.AUTH_SECRET ??= "test-only-secret-0123456789abcdef";

test("a sealed secret opens again, and looks different every time", () => {
  const plain = Buffer.from("12345678901234567890");
  const a = seal(plain);
  const b = seal(plain);
  assert.notEqual(a, b, "a new random IV each time");
  assert.ok(!a.includes(plain.toString("base64url")), "the plain key is not visible");
  assert.deepEqual(open(a), plain);
  assert.deepEqual(open(b), plain);
});

test("a changed or foreign value does not open", () => {
  const sealed = seal(Buffer.from("secret"));
  const parts = sealed.split(".");
  const flipped = Buffer.from(parts[3], "base64url");
  flipped[0] ^= 1;
  assert.throws(() => open([parts[0], parts[1], parts[2], flipped.toString("base64url")].join(".")));
  assert.throws(() => open("plain-text-key"));
});

test("another AUTH_SECRET cannot open it", () => {
  const sealed = seal(Buffer.from("secret"));
  const saved = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "a-completely-different-secret-value";
  try {
    assert.throws(() => open(sealed));
  } finally {
    process.env.AUTH_SECRET = saved;
  }
});
