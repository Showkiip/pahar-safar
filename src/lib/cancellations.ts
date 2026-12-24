import { prisma } from "./db";
import { refreshVendor } from "./metrics";
import { notify, notifyAdmins, type NotificationType } from "./notifications";
import { isWorse } from "./vendor-rules";
import type { CancelStanding } from "@prisma/client";

const MESSAGE: Record<Exclude<CancelStanding, "GOOD">, NotificationType> = {
  WARNING: "cancelWarning",
  FINAL_WARNING: "cancelFinalWarning",
  RESTRICTED: "cancelRestricted",
  UNDER_REVIEW: "cancelUnderReview",
};

// Recomputes the vendor's record after a cancellation and, when their standing got
// worse, tells them in the app, by WhatsApp and by email. A vendor sent for review is
// also reported to staff, who decide whether to suspend the account.
export async function refreshAfterCancellation(vendorId: string) {
  const { previous, standing } = await refreshVendor(vendorId);
  if (standing === "GOOD" || !isWorse(standing, previous)) return;

  const vendor = await prisma.vendor.findUnique({
    where: { id: vendorId },
    select: { userId: true, displayName: true, recentCancellations: true },
  });
  if (!vendor) return;
  const count = String(vendor.recentCancellations);
  await notify(vendor.userId, MESSAGE[standing], { count }, "/vendor");
  if (standing === "UNDER_REVIEW") {
    await notifyAdmins("cancelReviewNeeded", { name: vendor.displayName, count }, `/admin/vendors/${vendorId}`, "vendors.manage");
  }
}
