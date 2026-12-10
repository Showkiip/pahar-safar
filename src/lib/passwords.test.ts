import assert from "node:assert/strict";
import { test } from "node:test";
import { isDisposableEmail, passwordProblem } from "./passwords";

test("passwordProblem accepts a long password with letters and digits", () => {
  assert.equal(passwordProblem("blue-river-42-cloud"), null);
  assert.equal(passwordProblem("Hamza saw 3 snow leopards"), null);
});

test("passwordProblem refuses short, too long and single-kind passwords", () => {
  assert.equal(passwordProblem("abc12345"), "length");
  assert.equal(passwordProblem("a1".repeat(37)), "tooLong");
  // 72 bytes is the most bcrypt reads; multi-byte letters count as more than one.
  assert.equal(passwordProblem("ب1".repeat(25)), "tooLong");
  assert.equal(passwordProblem("onlyletterslong"), "mix");
  assert.equal(passwordProblem("12345678901234"), "mix");
});

test("passwordProblem catches common passwords with digits or symbols around them", () => {
  assert.equal(passwordProblem("Pakistan123!"), "common");
  assert.equal(passwordProblem("hunza2024"), "length");
  assert.equal(passwordProblem("Hunza2024!!"), "common");
  assert.equal(passwordProblem("123Password!"), "common");
  assert.equal(passwordProblem("1234567890ab"), "common");
  assert.equal(passwordProblem("aaaaaaaaaaaa"), "mix");
});

test("passwordProblem refuses the person's own name or email", () => {
  assert.equal(passwordProblem("ayesha-2026-trip", ["Ayesha Khan", "ayesha.k"]), "personal");
  assert.equal(passwordProblem("mountains-2026-x", ["Ayesha Khan", "ayesha.k"]), null);
  // Very short words are ignored, so "Ali" does not block every password with "ali" in it.
  assert.equal(passwordProblem("totally-valid-9", ["Ali"]), null);
});

test("isDisposableEmail knows throwaway inbox domains and their subdomains", () => {
  assert.equal(isDisposableEmail("x@mailinator.com"), true);
  assert.equal(isDisposableEmail("x@MAILINATOR.com"), true);
  assert.equal(isDisposableEmail("x@eu.yopmail.com"), true);
  assert.equal(isDisposableEmail("x@gmail.com"), false);
  assert.equal(isDisposableEmail("x@notmailinator.com"), false);
});
