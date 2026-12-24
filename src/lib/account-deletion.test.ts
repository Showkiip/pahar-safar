import assert from "node:assert/strict";
import test from "node:test";
import { ACTIVE_BOOKING, CONFIRM_WORD, DELETED_NAME, confirmationOk, deletionBlocker, filesToRemove } from "./account-deletion";
import { t } from "./strings";

const d = t.account.deletion;
const free = { role: "TOURIST" as const, deleted: false, activeTrips: 0, activeVendorBookings: 0 };

test("an account with nothing under way can be deleted", () => {
  assert.equal(deletionBlocker(free), null);
  assert.equal(deletionBlocker({ ...free, role: "VENDOR" }), null);
});

test("bookings under way, staff roles and deleted accounts stop it", () => {
  assert.equal(deletionBlocker({ ...free, activeTrips: 1 }), d.activeTrips(1));
  assert.match(deletionBlocker({ ...free, activeTrips: 2 }) ?? "", /2 bookings/);
  assert.equal(deletionBlocker({ ...free, role: "VENDOR", activeVendorBookings: 3 }), d.activeVendorBookings(3));
  assert.equal(deletionBlocker({ ...free, role: "ADMIN" }), d.staff);
  assert.equal(deletionBlocker({ ...free, role: "MODERATOR" }), d.staff);
  assert.equal(deletionBlocker({ ...free, deleted: true, activeTrips: 4 }), d.alreadyDeleted);
  // Finished and cancelled trips do not count.
  assert.deepEqual([...ACTIVE_BOOKING].sort(), ["CONFIRMED", "DISPUTED", "REQUESTED"]);
});

test("the typed word must be DELETE", () => {
  assert.equal(CONFIRM_WORD, "DELETE");
  for (const typed of ["DELETE", " delete ", "Delete"]) assert.equal(confirmationOk(typed), true, typed);
  for (const typed of ["", "DELET", "DELETE ME", "yes"]) assert.equal(confirmationOk(typed), false, typed);
});

test("every file of the account is found once", () => {
  const files = filesToRemove({
    kycKeys: ["kyc-front.jpg", "kyc-back.jpg"],
    vendorDocKeys: ["licence.pdf"],
    listings: [
      { photos: ["/uploads/listings/a.jpg", "/uploads/listings/b.jpg"], files: [{ url: "/uploads/files/plan.pdf", name: "Plan", size: 10 }] },
      { photos: ["/uploads/listings/a.jpg"], files: [] },
      { photos: null, files: "not a list" },
    ],
    messageAttachments: [
      [{ key: "chat-1.jpg", name: "a.jpg", type: "image/jpeg", size: 1 }],
      [{ key: "chat-2.pdf" }, { name: "no key" }, null],
      "broken",
    ],
  });
  assert.deepEqual(files.privateKeys, ["kyc-front.jpg", "kyc-back.jpg", "licence.pdf", "chat-1.jpg", "chat-2.pdf"]);
  assert.deepEqual(files.publicUrls, ["/uploads/listings/a.jpg", "/uploads/listings/b.jpg", "/uploads/files/plan.pdf"]);
});

test("others see Deleted user", () => {
  assert.equal(DELETED_NAME, "Deleted user");
});
