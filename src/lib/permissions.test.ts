import assert from "node:assert/strict";
import { test } from "node:test";
import { ASSIGNABLE_ROLES, can, homeFor, isStaff, PERMISSIONS } from "./permissions";

test("admins can do everything", () => {
  for (const permission of PERMISSIONS) assert.equal(can("ADMIN", permission), true, permission);
});

test("moderators work the review queues only", () => {
  for (const permission of ["admin.access", "kyc.review", "listings.review", "reviews.moderate", "bookings.view", "requests.view", "requests.manage"] as const) {
    assert.equal(can("MODERATOR", permission), true, permission);
  }
  for (const permission of ["analytics.view", "vendors.manage", "blog.manage", "users.view", "users.manageRoles", "users.manage", "records.delete", "bookings.manage"] as const) {
    assert.equal(can("MODERATOR", permission), false, permission);
  }
});

test("tourists, vendors and signed-out visitors have no staff permissions", () => {
  for (const permission of PERMISSIONS) {
    assert.equal(can("TOURIST", permission), false);
    assert.equal(can("VENDOR", permission), false);
    assert.equal(can(null, permission), false);
    assert.equal(can(undefined, permission), false);
  }
  assert.equal(isStaff("VENDOR"), false);
  assert.equal(isStaff("MODERATOR"), true);
});

test("each role lands on its own dashboard", () => {
  assert.equal(homeFor("TOURIST"), "/account");
  assert.equal(homeFor("VENDOR"), "/vendor");
  assert.equal(homeFor("MODERATOR"), "/admin");
  assert.equal(homeFor("ADMIN"), "/admin");
});

test("the vendor role cannot be handed out from the users page", () => {
  assert.equal(ASSIGNABLE_ROLES.includes("VENDOR"), false);
});
