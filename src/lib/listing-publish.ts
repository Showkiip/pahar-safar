// Listings go live without a staff check: a listing from an approved vendor is live as
// soon as it is published. A vendor still waiting for account approval keeps it PENDING,
// and it goes live when the account is approved. Staff can still take a listing offline.
import { prisma } from "./db";
import { refreshVendor } from "./metrics";
import { notify } from "./notifications";

export async function publishListing(listingId: string) {
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { vendor: true } });
  if (!listing || listing.vendor.verificationStatus !== "APPROVED") return false;
  const { count } = await prisma.listing.updateMany({
    where: { id: listingId, status: { in: ["DRAFT", "PENDING"] } },
    data: { status: "LIVE", rejectionReason: null, publishedAt: listing.publishedAt ?? new Date() },
  });
  if (!count) return false;
  await refreshVendor(listing.vendorId); // computes the new listing's rank
  await notify(listing.vendor.userId, "listingApproved", { listing: listing.title }, "/vendor/listings?tab=live");
  return true;
}

// When a vendor is approved, the listings they published while waiting go live.
export async function publishWaitingListings(vendorId: string) {
  const waiting = await prisma.listing.findMany({ where: { vendorId, status: "PENDING" }, select: { id: true } });
  for (const { id } of waiting) await publishListing(id);
}
