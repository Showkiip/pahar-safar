import assert from "node:assert/strict";
import { test } from "node:test";
import { devDatabaseProblem } from "./dev-database";

// Seeds and resets wipe tables, so they must never reach production.
const DEV = "mysql://pahar:pahar_dev@127.0.0.1:3308/pahar_safar";

test("the local development database is allowed", () => {
  assert.equal(devDatabaseProblem(DEV, "development"), null);
  assert.equal(devDatabaseProblem(DEV, undefined), null);
  assert.equal(devDatabaseProblem("mysql://pahar:x@localhost:3308/pahar_safar", undefined), null);
});

test("production is refused, even on localhost", () => {
  assert.ok(devDatabaseProblem(DEV, "production"));
  // Hostinger: the app and database share a server, so the host can be localhost on 3306.
  assert.ok(devDatabaseProblem("mysql://u123_admin:pw@localhost:3306/u123_pahar", undefined));
  assert.ok(devDatabaseProblem("mysql://u123_admin:pw@localhost/u123_pahar", undefined));
  assert.ok(devDatabaseProblem("mysql://u123_admin:pw@srv123.hstgr.io:3308/u123_pahar", undefined));
});

test("a missing or broken DATABASE_URL is refused", () => {
  assert.ok(devDatabaseProblem(undefined, undefined));
  assert.ok(devDatabaseProblem("", undefined));
  assert.ok(devDatabaseProblem("not a url", undefined));
});
