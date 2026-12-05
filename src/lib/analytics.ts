import type { CategoryKey, PackageTier } from "@prisma/client";
import { addDays, buildPeriod, pakistanDay, type Range } from "./analytics-core";
import { prisma } from "./db";
import { toDateString, todayInPakistan } from "./format";
import { getCities } from "./queries";

export type Breakdown = { label: string; count: number; value: number };
export type Comparison = { current: number; previous: number };

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

type Tally = { count: number; value: number };

function add<K>(map: Map<K, Tally>, key: K, value: number) {
  const entry = map.get(key) ?? { count: 0, value: 0 };
  entry.count += 1;
  entry.value += value;
  map.set(key, entry);
}

// Both dashboards use this. Passing a vendorId limits every figure to that vendor.
export async function getAnalytics(range: Range, vendorId?: string) {
  const period = buildPeriod(range, todayInPakistan());
  // createdAt is UTC and Pakistan is ahead of it, so start a day early and filter by Pakistan date.
  const since = asDate(addDays(period.prevStart, -1));
  const scope = vendorId ? { listing: { vendorId } } : {};

  const [bookings, stats, reviews, cities] = await Promise.all([
    prisma.booking.findMany({
      where: { ...scope, createdAt: { gte: since } },
      select: {
        createdAt: true,
        status: true,
        totalPrice: true,
        confirmedAt: true,
        cancelledBy: true,
        package: { select: { tier: true } },
        listing: {
          select: {
            id: true,
            title: true,
            location: { select: { path: true } },
            category: { select: { key: true } },
            vendor: { select: { id: true, displayName: true } },
          },
        },
      },
    }),
    prisma.listingDailyStat.findMany({
      where: { ...scope, day: { gte: asDate(period.prevStart) } },
      select: { day: true, impressions: true, clicks: true, listing: { select: { id: true, title: true } } },
    }),
    prisma.review.findMany({
      where: { ...scope, hidden: false, createdAt: { gte: since } },
      select: { createdAt: true, rating: true },
    }),
    getCities(),
  ]);

  const indexOf = new Map(period.buckets.map((b, i) => [b.key, i]));
  const requestSeries = period.buckets.map(() => 0);
  const valueSeries = period.buckets.map(() => 0);

  const requests: Comparison = { current: 0, previous: 0 };
  const value: Comparison = { current: 0, previous: 0 };
  const cancelled: Comparison = { current: 0, previous: 0 };
  const accepted: Comparison = { current: 0, previous: 0 };
  const declined: Comparison = { current: 0, previous: 0 };
  const impressions: Comparison = { current: 0, previous: 0 };
  const clicks: Comparison = { current: 0, previous: 0 };
  let completed = 0;

  const byCategory = new Map<CategoryKey, Tally>();
  const byCity = new Map<string, Tally>();
  const byTier = new Map<PackageTier, Tally>();
  const byVendor = new Map<string, Tally & { name: string }>();
  const byListing = new Map<string, { title: string; impressions: number; clicks: number; requests: number; value: number }>();

  const listingRow = (id: string, title: string) => {
    const row = byListing.get(id) ?? { title, impressions: 0, clicks: 0, requests: 0, value: 0 };
    byListing.set(id, row);
    return row;
  };

  for (const booking of bookings) {
    const day = pakistanDay(booking.createdAt);
    if (day < period.prevStart) continue;
    const slot = day >= period.start ? "current" : "previous";
    const worth = booking.status === "CONFIRMED" || booking.status === "COMPLETED" ? booking.totalPrice : 0;
    const wasAccepted = booking.confirmedAt !== null;
    const wasDeclined = booking.status === "CANCELLED" && booking.cancelledBy === "VENDOR" && !wasAccepted;

    requests[slot] += 1;
    value[slot] += worth;
    if (booking.status === "CANCELLED") cancelled[slot] += 1;
    if (wasAccepted) accepted[slot] += 1;
    if (wasDeclined) declined[slot] += 1;
    if (slot === "previous") continue;

    if (booking.status === "COMPLETED") completed += 1;
    const index = indexOf.get(period.keyOf(day));
    if (index !== undefined) {
      requestSeries[index] += 1;
      valueSeries[index] += worth;
    }

    const { listing } = booking;
    add(byCategory, listing.category.key, worth);
    add(byCity, listing.location.path.split("/").slice(0, 3).join("/"), worth);
    // Bookings from accepted offers have no package tier.
    if (booking.package) add(byTier, booking.package.tier, worth);
    const vendor = byVendor.get(listing.vendor.id) ?? { name: listing.vendor.displayName, count: 0, value: 0 };
    vendor.count += 1;
    vendor.value += worth;
    byVendor.set(listing.vendor.id, vendor);

    const row = listingRow(listing.id, listing.title);
    row.requests += 1;
    row.value += worth;
  }

  for (const stat of stats) {
    const slot = toDateString(stat.day) >= period.start ? "current" : "previous";
    impressions[slot] += stat.impressions;
    clicks[slot] += stat.clicks;
    if (slot === "current") {
      const row = listingRow(stat.listing.id, stat.listing.title);
      row.impressions += stat.impressions;
      row.clicks += stat.clicks;
    }
  }

  const ratingOf = (slot: "current" | "previous") => {
    const list = reviews
      .map((r) => ({ day: pakistanDay(r.createdAt), rating: r.rating }))
      .filter((r) => (slot === "current" ? r.day >= period.start : r.day >= period.prevStart && r.day < period.start));
    return list.length ? list.reduce((sum, r) => sum + r.rating, 0) / list.length : null;
  };

  const cityName = new Map(cities.map((c) => [c.path, c.name]));
  const sorted = (rows: Breakdown[]) => rows.sort((a, b) => b.count - a.count || b.value - a.value);

  return {
    period,
    requests,
    value,
    cancelled,
    accepted,
    declined,
    impressions,
    clicks,
    completed,
    rating: { current: ratingOf("current"), previous: ratingOf("previous") },
    requestSeries,
    valueSeries,
    byCategory: [...byCategory].map(([key, tally]) => ({ key, ...tally })).sort((a, b) => b.count - a.count),
    byTier: [...byTier].map(([key, tally]) => ({ key, ...tally })).sort((a, b) => b.count - a.count),
    byCity: sorted([...byCity].map(([path, tally]) => ({ label: cityName.get(path) ?? path, ...tally }))),
    topVendors: sorted([...byVendor.values()].map(({ name, ...tally }) => ({ label: name, ...tally }))).slice(0, 8),
    listings: [...byListing.values()].sort((a, b) => b.requests - a.requests || b.impressions - a.impressions).slice(0, 10),
  };
}

export type Analytics = Awaited<ReturnType<typeof getAnalytics>>;

export async function getGrowth(range: Range) {
  const period = buildPeriod(range, todayInPakistan());
  const since = asDate(addDays(period.prevStart, -1));
  const [users, vendors] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.vendor.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
  ]);

  const count = (rows: { createdAt: Date }[]): Comparison => {
    const days = rows.map((r) => pakistanDay(r.createdAt));
    return {
      current: days.filter((d) => d >= period.start).length,
      previous: days.filter((d) => d >= period.prevStart && d < period.start).length,
    };
  };

  const indexOf = new Map(period.buckets.map((b, i) => [b.key, i]));
  const userSeries = period.buckets.map(() => 0);
  for (const user of users) {
    const day = pakistanDay(user.createdAt);
    if (day < period.start) continue;
    const index = indexOf.get(period.keyOf(day));
    if (index !== undefined) userSeries[index] += 1;
  }
  return { period, users: count(users), vendors: count(vendors), userSeries };
}
