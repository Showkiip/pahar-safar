import type { CancelStanding, VendorLevel } from "@prisma/client";
import { prisma } from "./db";
import { listingAllowance } from "./vendor-rules";

type VendorLike = { id: string; level: VendorLevel; cancelStanding: CancelStanding };

// Listings live or waiting for approval count against the level's limit. Drafts do
// not, so a vendor can prepare a listing before a slot opens.
export async function listingsInUse(vendorId: string, exceptListingId?: string) {
  return prisma.listing.count({
    where: { vendorId, status: { in: ["LIVE", "PENDING"] }, ...(exceptListingId && { id: { not: exceptListingId } }) },
  });
}

export async function canCreateListing(vendor: VendorLike) {
  return listingAllowance(vendor.level, vendor.cancelStanding, await listingsInUse(vendor.id));
}
