import type { CategoryKey, Prisma } from "@prisma/client";
import { prisma } from "./db";
import { formatDate } from "./format";
import { t } from "./strings";

// Location paths look like pakistan/gilgit-baltistan/hunza/karimabad: the first three
// parts are the city, which is what a trip request is tied to.
export function cityPathOf(path: string) {
  const parts = path.split("/");
  return parts.length >= 3 ? parts.slice(0, 3).join("/") : null;
}

// Live listings that can answer a request: same category, inside the request's city,
// from an approved vendor.
export function listingsForRequest(categoryId: string, cityPath: string): Prisma.ListingWhereInput {
  return {
    status: "LIVE",
    categoryId,
    vendor: { verificationStatus: "APPROVED" },
    location: { OR: [{ path: cityPath }, { path: { startsWith: `${cityPath}/` } }] },
  };
}

// Requests this vendor may offer on: those matching the category and city of one of
// their live listings, and never their own.
export async function requestsForVendor(vendor: { id: string; userId: string }): Promise<Prisma.TripRequestWhereInput | null> {
  const listings = await prisma.listing.findMany({
    where: { vendorId: vendor.id, status: "LIVE" },
    select: { categoryId: true, location: { select: { path: true } } },
  });
  const pairs = new Map<string, { categoryId: string; path: string }>();
  for (const listing of listings) {
    const path = cityPathOf(listing.location.path);
    if (path) pairs.set(`${listing.categoryId}|${path}`, { categoryId: listing.categoryId, path });
  }
  if (!pairs.size) return null;
  return {
    touristId: { not: vendor.userId },
    OR: [...pairs.values()].map((p) => ({ categoryId: p.categoryId, location: { path: p.path } })),
  };
}

export async function startingPricesFor(categoryId: string, cityPath: string) {
  const listings = await prisma.listing.findMany({
    where: listingsForRequest(categoryId, cityPath),
    select: { startingPrice: true },
  });
  return listings.map((l) => l.startingPrice ?? 0);
}

// "Transport in Skardu, 12 Jun 2027", used in lists and notifications.
export function tripLabel(request: { category: { key: CategoryKey }; location: { name: string }; startDate: Date }) {
  return `${t.requests.summary(t.categories[request.category.key].name, request.location.name)}, ${formatDate(request.startDate)}`;
}
