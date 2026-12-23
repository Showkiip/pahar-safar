import type { CategoryKey, Prisma } from "@prisma/client";
import { cache } from "react";
import { PHASE_ONE_CATEGORIES } from "./categories";
import { prisma } from "./db";

export const PAGE_SIZE = 24;

export const cardSelect = {
  id: true,
  slug: true,
  title: true,
  photos: true,
  ratingAvg: true,
  reviewCount: true,
  startingPrice: true,
  vendor: { select: { displayName: true, level: true } },
} satisfies Prisma.ListingSelect;

// Photos are read back as a list by the client in db.ts.
export type ListingCardData = Omit<Prisma.ListingGetPayload<{ select: typeof cardSelect }>, "photos"> & { photos: string[] };

export type SearchFilters = {
  q?: string;
  category?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
};

const STOP_WORDS = new Set(["in", "at", "the", "near", "for", "a", "an", "of", "to"]);

// Words in a query that mean a category rather than text to match.
const CATEGORY_WORDS: Record<string, CategoryKey> = {
  hotel: "STAY",
  hotels: "STAY",
  stay: "STAY",
  stays: "STAY",
  guesthouse: "STAY",
  jeep: "TRANSPORT",
  jeeps: "TRANSPORT",
  car: "TRANSPORT",
  cars: "TRANSPORT",
  transport: "TRANSPORT",
  guide: "GUIDE",
  guides: "GUIDE",
};

function locationClause(path: string): Prisma.ListingWhereInput {
  return { location: { OR: [{ path }, { path: { startsWith: `${path}/` } }] } };
}

export function buildWhere(filters: SearchFilters): Prisma.ListingWhereInput {
  const and: Prisma.ListingWhereInput[] = [];
  const tokens = (filters.q ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .slice(0, 8);

  const impliedCategories = new Set<CategoryKey>();
  for (const token of tokens) {
    const category = CATEGORY_WORDS[token];
    if (category) {
      impliedCategories.add(category);
      continue;
    }
    and.push({
      OR: [
        { title: { contains: token } },
        { description: { contains: token } },
        { tags: { array_contains: [token] } },
        { location: { path: { contains: token } } },
        { vendor: { displayName: { contains: token } } },
      ],
    });
  }
  if (impliedCategories.size) and.push({ category: { key: { in: [...impliedCategories] } } });
  if (filters.category) and.push({ category: { slug: filters.category } });
  if (filters.location) and.push(locationClause(filters.location));
  if (filters.minPrice !== undefined) and.push({ startingPrice: { gte: filters.minPrice } });
  if (filters.maxPrice !== undefined) and.push({ startingPrice: { lte: filters.maxPrice } });
  if (filters.minRating !== undefined) and.push({ ratingAvg: { gte: filters.minRating } });

  return { status: "LIVE", AND: and };
}

function orderFor(sort?: string): Prisma.ListingOrderByWithRelationInput[] {
  const tieBreak: Prisma.ListingOrderByWithRelationInput = { id: "asc" };
  switch (sort) {
    case "price_asc":
      return [{ startingPrice: "asc" }, tieBreak];
    case "price_desc":
      return [{ startingPrice: "desc" }, tieBreak];
    case "rating":
      return [{ ratingAvg: "desc" }, { reviewCount: "desc" }, tieBreak];
    default:
      return [{ rankScore: "desc" }, tieBreak];
  }
}

export async function searchListings(filters: SearchFilters) {
  const where = buildWhere(filters);
  const page = Math.max(1, filters.page ?? 1);
  const size = filters.pageSize ?? PAGE_SIZE;
  const [items, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      select: cardSelect,
      orderBy: orderFor(filters.sort),
      take: size,
      skip: (page - 1) * size,
    }),
    prisma.listing.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / size)) };
}

export const getActiveCategories = cache(async () => {
  const categories = await prisma.category.findMany({ where: { active: true } });
  return PHASE_ONE_CATEGORIES.flatMap((key) => categories.filter((c) => c.key === key));
});

export const getCities = cache(() =>
  prisma.location.findMany({ where: { type: "CITY" }, orderBy: { name: "asc" }, select: { name: true, path: true } }),
);

// Resolves /pakistan/gilgit-baltistan/hunza/hotels into a place and a category.
export const resolveSegments = cache(async (segments: string[]) => {
  const categories = await getActiveCategories();
  const last = segments[segments.length - 1];
  const category = categories.find((c) => c.slug === last) ?? null;
  const locationSegments = category ? segments.slice(0, -1) : segments;
  if (!locationSegments.length) return null;

  const location = await prisma.location.findUnique({
    where: { path: locationSegments.join("/") },
    include: { children: { orderBy: { name: "asc" } } },
  });
  if (!location) return null;

  const paths = locationSegments.map((_, i) => locationSegments.slice(0, i + 1).join("/"));
  const trail = await prisma.location.findMany({ where: { path: { in: paths } }, select: { name: true, path: true } });
  trail.sort((a, b) => a.path.length - b.path.length);
  return { location, category, trail };
});

export async function getLocationTree() {
  return prisma.location.findMany({
    select: { id: true, name: true, type: true, parentId: true },
    orderBy: { name: "asc" },
  });
}
