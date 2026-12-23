import assert from "node:assert/strict";
import { test } from "node:test";
import { ACCOUNT_MAX_FAILED, accountKey, addressKey, lockAfterFailure, MAX_FAILED_LOGINS } from "./login-lock";

test("wrong passwords from one address lock only that address", () => {
  assert.equal(lockAfterFailure(MAX_FAILED_LOGINS - 1, MAX_FAILED_LOGINS - 1), "none");
  assert.equal(lockAfterFailure(MAX_FAILED_LOGINS, MAX_FAILED_LOGINS), "address");
});

test("another person's wrong passwords do not lock the owner's address", () => {
  // The attacker's address reached the limit; the owner's own address has no failures.
  const attacker = addressKey("user1", "203.0.113.9", null);
  const owner = addressKey("user1", "198.51.100.4", null);
  assert.notEqual(attacker, owner);
  assert.equal(lockAfterFailure(0 + 1, MAX_FAILED_LOGINS + 1), "none", "owner's first slip is not a lock");
});

test("guessing spread over many addresses locks the whole account", () => {
  assert.equal(lockAfterFailure(1, ACCOUNT_MAX_FAILED - 1), "none");
  assert.equal(lockAfterFailure(1, ACCOUNT_MAX_FAILED), "account");
});

test("a new password starts fresh counters", () => {
  const before = new Date("2026-12-01T10:00:00Z");
  const after = new Date("2026-12-01T10:05:00Z");
  assert.notEqual(addressKey("u", "1.2.3.4", before), addressKey("u", "1.2.3.4", after));
  assert.notEqual(accountKey("u", before), accountKey("u", after));
  assert.equal(addressKey("u", "1.2.3.4", null), addressKey("u", "1.2.3.4", null));
});
