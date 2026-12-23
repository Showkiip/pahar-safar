import assert from "node:assert/strict";
import { test } from "node:test";
import {
  base32Decode,
  base32Encode,
  hashBackupCode,
  looksLikeBackupCode,
  newBackupCodes,
  normalizeBackupCode,
  otpauthUrl,
  totpCode,
  totpStep,
  verifyTotp,
} from "./totp";

// The SHA-1 test key from RFC 6238, appendix B.
const RFC_KEY = Buffer.from("12345678901234567890", "ascii");

test("codes match the RFC 6238 test values", () => {
  const cases: [number, string][] = [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
  ];
  for (const [seconds, expected] of cases) {
    assert.equal(totpCode(RFC_KEY, totpStep(seconds * 1000), 8), expected, `t=${seconds}`);
    // 6-digit codes are the last 6 digits of the same number.
    assert.equal(totpCode(RFC_KEY, totpStep(seconds * 1000)), expected.slice(2));
  }
});

test("base32 matches the RFC 4648 examples and round-trips", () => {
  assert.equal(base32Encode(Buffer.from("foobar")), "MZXW6YTBOI");
  assert.equal(base32Decode("MZXW6YTBOI").toString(), "foobar");
  assert.equal(base32Decode("mzxw 6ytb-oi").toString(), "foobar");
  assert.throws(() => base32Decode("not base32!"));
});

test("a code from the phone is accepted, with one step of clock drift", () => {
  const now = 1_800_000_000_000;
  const step = totpStep(now);
  assert.equal(verifyTotp(RFC_KEY, totpCode(RFC_KEY, step), now, null), step);
  assert.equal(verifyTotp(RFC_KEY, totpCode(RFC_KEY, step - 1), now, null), step - 1);
  assert.equal(verifyTotp(RFC_KEY, totpCode(RFC_KEY, step + 1), now, null), step + 1);
  assert.equal(verifyTotp(RFC_KEY, totpCode(RFC_KEY, step - 2), now, null), null, "too old");
  const spaced = totpCode(RFC_KEY, step).replace(/^(\d{3})/, "$1 ");
  assert.equal(verifyTotp(RFC_KEY, spaced, now, null), step, "a space in the middle is fine");
});

test("a code cannot be used twice", () => {
  const now = 1_800_000_000_000;
  const step = totpStep(now);
  const code = totpCode(RFC_KEY, step);
  const used = verifyTotp(RFC_KEY, code, now, null);
  assert.equal(used, step);
  assert.equal(verifyTotp(RFC_KEY, code, now, used), null, "same code again");
  assert.equal(verifyTotp(RFC_KEY, totpCode(RFC_KEY, step - 1), now, used), null, "an older code");
});

test("wrong or malformed codes are refused", () => {
  const now = 1_800_000_000_000;
  for (const bad of ["", "12345", "1234567", "abcdef", "000000"]) {
    if (bad === totpCode(RFC_KEY, totpStep(now))) continue;
    assert.equal(verifyTotp(RFC_KEY, bad, now, null), null, bad);
  }
});

test("the QR link carries the key and the issuer", () => {
  const url = new URL(otpauthUrl("admin@paharsafar.test", RFC_KEY));
  assert.equal(url.protocol, "otpauth:");
  assert.equal(url.searchParams.get("secret"), base32Encode(RFC_KEY));
  assert.equal(url.searchParams.get("issuer"), "Pahar Safar");
  assert.match(decodeURIComponent(url.pathname), /Pahar Safar:admin@paharsafar\.test$/);
});

test("10 backup codes, all different, easy to type, matched loosely", () => {
  const codes = newBackupCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) {
    assert.match(code, /^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);
    assert.ok(looksLikeBackupCode(code));
    assert.equal(hashBackupCode(code), hashBackupCode(code.toLowerCase().replace("-", " ")));
  }
  assert.equal(normalizeBackupCode("k7qx2 mrp9d"), "K7QX2MRP9D");
  assert.equal(looksLikeBackupCode("123456"), false, "a 6-digit app code is not a backup code");
  assert.notEqual(hashBackupCode(codes[0]), hashBackupCode(codes[1]));
});
