import assert from "node:assert/strict";
import { test } from "node:test";
import { pickClientIp } from "./client-ip";

const from = (headers: Record<string, string>) => (name: string) => headers[name] ?? null;

test("X-Real-IP, set by Hostinger's proxy, wins", () => {
  assert.equal(pickClientIp(from({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1, 203.0.113.7" })), "203.0.113.7");
});

test("without X-Real-IP, only the last X-Forwarded-For entry is trusted", () => {
  // The first entries were typed by the visitor and must not change their limit.
  assert.equal(pickClientIp(from({ "x-forwarded-for": "6.6.6.6, 7.7.7.7, 198.51.100.4" })), "198.51.100.4");
  assert.equal(pickClientIp(from({ "x-forwarded-for": "198.51.100.4" })), "198.51.100.4");
});

test("a faked first X-Forwarded-For entry gives the same key as no fake", () => {
  const honest = pickClientIp(from({ "x-forwarded-for": "198.51.100.4" }));
  const faked = pickClientIp(from({ "x-forwarded-for": "10.0.0.99, 198.51.100.4" }));
  assert.equal(faked, honest);
});

test("ports, brackets and IPv6 are handled", () => {
  assert.equal(pickClientIp(from({ "x-real-ip": "203.0.113.7:51234" })), "203.0.113.7");
  assert.equal(pickClientIp(from({ "x-real-ip": "[2001:DB8::1]:443" })), "2001:db8::1");
  assert.equal(pickClientIp(from({ "x-real-ip": "2001:db8::1" })), "2001:db8::1");
});

test("junk headers are ignored, not used as keys", () => {
  assert.equal(pickClientIp(from({ "x-real-ip": "not-an-ip", "x-forwarded-for": "evil" })), "unknown");
  assert.equal(pickClientIp(from({ "x-real-ip": "hello", "x-forwarded-for": "1.2.3.4, 198.51.100.4" })), "198.51.100.4");
  assert.equal(pickClientIp(from({ "cf-connecting-ip": "9.9.9.9" })), "unknown");
  assert.equal(pickClientIp(from({})), "unknown");
});
