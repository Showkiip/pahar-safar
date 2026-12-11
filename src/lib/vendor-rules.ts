import type { CancelStanding, VendorLevel } from "@prisma/client";

// What a vendor may do, by level and by cancellation record. Free of database code so
// the pages, the server actions and the tests all read the same rules.

export type LevelLimits = {
  // null means no limit.
  listings: number | null;
  // Photos per listing, never more than the category allows.
  photos: number;
  // PDF brochures or itineraries per listing.
  pdfs: number;
};

export const LEVEL_LIMITS: Record<VendorLevel, LevelLimits> = {
  NEW: { listings: 3, photos: 5, pdfs: 1 },
  VERIFIED: { listings: 10, photos: 8, pdfs: 3 },
  TOP_RATED: { listings: null, photos: 8, pdfs: 5 },
};

export const LEVEL_ORDER: VendorLevel[] = ["NEW", "VERIFIED", "TOP_RATED"];

export function photoLimit(level: VendorLevel, categoryMax: number) {
  return Math.min(categoryMax, LEVEL_LIMITS[level].photos);
}

// Only vendor cancellations of bookings they had already confirmed count. Declining a
// request is not a cancellation, and neither is a tourist cancelling.
export const CANCEL_WINDOW_DAYS = 90;
// A rate means little on a handful of bookings, so it only applies from this many.
export const MIN_BOOKINGS_FOR_RATE = 5;

export const STANDING_RULES = {
  WARNING: { cancellations: 1 },
  FINAL_WARNING: { cancellations: 2 },
  RESTRICTED: { cancellations: 3, rate: 0.2 },
  UNDER_REVIEW: { cancellations: 5, rate: 0.3 },
} as const;

export const STANDING_ORDER: CancelStanding[] = ["GOOD", "WARNING", "FINAL_WARNING", "RESTRICTED", "UNDER_REVIEW"];

export function cancelStanding(recentCancellations: number, recentConfirmed: number): CancelStanding {
  const rate = recentConfirmed >= MIN_BOOKINGS_FOR_RATE ? recentCancellations / recentConfirmed : 0;
  const r = STANDING_RULES;
  if (recentCancellations >= r.UNDER_REVIEW.cancellations || rate > r.UNDER_REVIEW.rate) return "UNDER_REVIEW";
  if (recentCancellations >= r.RESTRICTED.cancellations || rate > r.RESTRICTED.rate) return "RESTRICTED";
  if (recentCancellations >= r.FINAL_WARNING.cancellations) return "FINAL_WARNING";
  if (recentCancellations >= r.WARNING.cancellations) return "WARNING";
  return "GOOD";
}

export function isWorse(next: CancelStanding, previous: CancelStanding) {
  return STANDING_ORDER.indexOf(next) > STANDING_ORDER.indexOf(previous);
}

// Search ranking is multiplied by this, so unreliable vendors sink without vanishing.
export const STANDING_RANK_FACTOR: Record<CancelStanding, number> = {
  GOOD: 1,
  WARNING: 1,
  FINAL_WARNING: 0.85,
  RESTRICTED: 0.7,
  UNDER_REVIEW: 0.5,
};

// Top rated needs a clean recent record, on top of the rating rules in ranking.ts.
export function standingAllowsTopRated(standing: CancelStanding) {
  return standing === "GOOD" || standing === "WARNING";
}

export function canAddListings(standing: CancelStanding) {
  return standing !== "RESTRICTED" && standing !== "UNDER_REVIEW";
}

export type ListingAllowance =
  | { ok: true; used: number; limit: number | null }
  | { ok: false; reason: "limit" | "standing"; used: number; limit: number | null };

// `used` counts the vendor's live and waiting listings. A listing that was published
// before is not new, so returning it after an edit is always allowed.
export function listingAllowance(
  level: VendorLevel,
  standing: CancelStanding,
  used: number,
  alreadyPublished = false,
): ListingAllowance {
  const limit = LEVEL_LIMITS[level].listings;
  if (alreadyPublished) return { ok: true, used, limit };
  if (!canAddListings(standing)) return { ok: false, reason: "standing", used, limit };
  if (limit !== null && used >= limit) return { ok: false, reason: "limit", used, limit };
  return { ok: true, used, limit };
}

export function nextLevel(level: VendorLevel): VendorLevel | null {
  const i = LEVEL_ORDER.indexOf(level);
  return LEVEL_ORDER[i + 1] ?? null;
}
