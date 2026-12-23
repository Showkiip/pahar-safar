import type { CategoryKey, Prisma, ProviderType } from "@prisma/client";
import { prisma, type Tx } from "./db";
import { formatDate } from "./format";
import { t } from "./strings";
import { requestKindsFor } from "./trip-requests";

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

// Requests this vendor may see and answer: those matching the category and city of
// one of their live listings, plus every request type that fits their kind of
// business (a guide sees guide requests and complete tours anywhere). Never their own.
export async function requestsForVendor(vendor: {
  id: string;
  userId: string;
  providerType: ProviderType | null;
}): Promise<Prisma.TripRequestWhereInput | null> {
  const listings = await prisma.listing.findMany({
    where: { vendorId: vendor.id, status: "LIVE" },
    select: { categoryId: true, location: { select: { path: true } } },
  });
  const pairs = new Map<string, { categoryId: string; path: string }>();
  for (const listing of listings) {
    const path = cityPathOf(listing.location.path);
    if (path) pairs.set(`${listing.categoryId}|${path}`, { categoryId: listing.categoryId, path });
  }
  const kinds = requestKindsFor(vendor.providerType);
  const ways: Prisma.TripRequestWhereInput[] = [
    ...[...pairs.values()].map((p) => ({ categoryId: p.categoryId, location: { path: p.path } })),
    ...(kinds.length ? [{ category: { key: { in: kinds } } }] : []),
  ];
  if (!ways.length) return null;
  return { touristId: { not: vendor.userId }, OR: ways };
}

// User ids of approved vendors to tell about a new request: the same rule as above,
// seen from the request's side.
export async function vendorUsersForRequest(request: { categoryId: string; categoryKey: CategoryKey; cityPath: string | null }) {
  const fitting = (Object.keys(PROVIDER_TYPES) as ProviderType[]).filter((type) => requestKindsFor(type).includes(request.categoryKey));
  const [byType, byListing] = await Promise.all([
    prisma.vendor.findMany({
      where: { verificationStatus: "APPROVED", providerType: { in: fitting } },
      select: { userId: true },
    }),
    request.cityPath
      ? prisma.listing.findMany({ where: listingsForRequest(request.categoryId, request.cityPath), select: { vendor: { select: { userId: true } } } })
      : [],
  ]);
  return new Set([...byType.map((v) => v.userId), ...byListing.map((l) => l.vendor.userId)]);
}

const PROVIDER_TYPES: Record<ProviderType, true> = {
  HOTEL: true,
  TRAVEL_AGENCY: true,
  TOUR_OPERATOR: true,
  TRANSPORT: true,
  GUIDE: true,
  DRIVER: true,
};

// The hidden listing that holds a vendor's offers sent without one of their own
// listings. Made the first time it is needed; it never shows in search or lists.
export async function customListingFor(tx: Tx, vendor: { id: string; displayName: string }, locationId: string) {
  const existing = await tx.listing.findFirst({ where: { vendorId: vendor.id, status: "CUSTOM" }, select: { id: true } });
  if (existing) return existing.id;
  const category = await tx.category.findUniqueOrThrow({ where: { key: "TOUR_PACKAGE" }, select: { id: true } });
  const created = await tx.listing.create({
    data: {
      vendorId: vendor.id,
      categoryId: category.id,
      locationId,
      slug: `custom-trips-${vendor.id}`,
      title: t.requests.customTitle(vendor.displayName),
      status: "CUSTOM",
    },
    select: { id: true },
  });
  return created.id;
}

export async function startingPricesFor(categoryId: string, cityPath: string) {
  const listings = await prisma.listing.findMany({
    where: listingsForRequest(categoryId, cityPath),
    select: { startingPrice: true },
  });
  return listings.map((l) => l.startingPrice ?? 0);
}

// "Transport in Skardu, 12 Jun 2027" or "Complete tour in Gilgit-Baltistan, 12 Jun 2027",
// used in lists and notifications.
export function tripLabel(request: { category: { key: CategoryKey }; location: { name: string }; startDate: Date }) {
  return `${requestTitle(request)}, ${formatDate(request.startDate)}`;
}

export function requestTitle(request: { category: { key: CategoryKey }; location: { name: string } }) {
  return request.category.key === "TOUR_PACKAGE"
    ? t.requests.tourSummary(request.location.name)
    : t.requests.summary(t.categories[request.category.key].name, request.location.name);
}

export function asIdList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : [];
}

// City names for the places on complete tours, looked up once for a whole list.
export async function placeNamesFor(requests: { places: unknown }[]): Promise<Record<string, string>> {
  const ids = [...new Set(requests.flatMap((r) => asIdList(r.places)))];
  if (!ids.length) return {};
  const rows = await prisma.location.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return Object.fromEntries(rows.map((row) => [row.id, row.name]));
}
