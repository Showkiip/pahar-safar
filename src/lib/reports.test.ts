import assert from "node:assert/strict";
import test from "node:test";
import { can } from "./permissions";
import {
  canResolveReport,
  parseCategory,
  parseReportOutcome,
  parseTarget,
  REPORT_CATEGORIES,
  REPORT_DETAILS_MAX,
  REPORT_DETAILS_MIN,
  reportBlocker,
  reportDetailsError,
  REPORTS_PER_DAY,
} from "./reports";
import { t } from "./strings";

test("only known targets, reasons and outcomes are read", () => {
  assert.equal(parseTarget("LISTING"), "LISTING");
  assert.equal(parseTarget("VENDOR"), "VENDOR");
  for (const bad of ["listing", "USER", "", null, undefined, 1]) assert.equal(parseTarget(bad), null, String(bad));
  for (const c of REPORT_CATEGORIES) assert.equal(parseCategory(c), c);
  for (const bad of ["scam", "SPAM", "", null]) assert.equal(parseCategory(bad), null, String(bad));
  assert.equal(parseReportOutcome("ACTION_TAKEN"), "ACTION_TAKEN");
  assert.equal(parseReportOutcome("NO_ACTION"), "NO_ACTION");
  assert.equal(parseReportOutcome("COMPLETED"), null);
});

test("every reason has a label people see", () => {
  for (const c of REPORT_CATEGORIES) assert.ok(t.reports.categories[c].length > 5, c);
});

test("what happened must be 20 to 500 characters, not counting spaces around it", () => {
  assert.equal(REPORT_DETAILS_MIN, 20);
  assert.equal(REPORT_DETAILS_MAX, 500);
  assert.equal(reportDetailsError("x".repeat(19)), true);
  assert.equal(reportDetailsError(`   ${"x".repeat(19)}   `), true);
  assert.equal(reportDetailsError("x".repeat(20)), false);
  assert.equal(reportDetailsError("x".repeat(500)), false);
  assert.equal(reportDetailsError("x".repeat(501)), true);
});

test("people cannot report themselves, their own team or a deleted business", () => {
  const base = { reporterId: "u1", vendorUserId: "u2", vendorDeleted: false, sameTeam: false };
  assert.equal(reportBlocker(base), null);
  assert.equal(reportBlocker({ ...base, vendorUserId: "u1" }), t.reports.errors.own);
  assert.equal(reportBlocker({ ...base, sameTeam: true }), t.reports.errors.team);
  assert.equal(reportBlocker({ ...base, vendorDeleted: true }), t.reports.errors.gone);
});

test("a report is closed once", () => {
  assert.equal(canResolveReport({ outcome: null }), true);
  assert.equal(canResolveReport({ outcome: "NO_ACTION" }), false);
  assert.equal(canResolveReport({ outcome: "ACTION_TAKEN" }), false);
});

test("moderators and admins handle reports, nobody else; five a day per person", () => {
  assert.equal(can("MODERATOR", "reports.manage"), true);
  assert.equal(can("ADMIN", "reports.manage"), true);
  assert.equal(can("VENDOR", "reports.manage"), false);
  assert.equal(can("TOURIST", "reports.manage"), false);
  assert.equal(REPORTS_PER_DAY, 5);
});
