import type { Metadata } from "next";
import { AdminShell } from "@/components/admin-shell";
import { BreakdownBars, CountTile, Funnel, ListingTable, MoneyTile, RangeChips, RateTile, SeriesChart } from "@/components/analytics-panels";
import { getAnalytics, getGrowth } from "@/lib/analytics";
import { parseRange } from "@/lib/analytics-core";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.analytics.title, robots: { index: false } };

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  await requirePermission("analytics.view", "/admin/analytics");
  const range = parseRange((await searchParams).range);
  const a = t.analytics;
  const [data, growth] = await Promise.all([getAnalytics(range), getGrowth(range)]);

  return (
    <AdminShell active="analytics">
      <RangeChips base="/admin/analytics" current={range} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CountTile label={a.requests} stat={data.requests} />
        <MoneyTile label={a.value} stat={data.value} />
        <CountTile label={a.newUsers} stat={growth.users} />
        <CountTile label={a.newVendors} stat={growth.vendors} />
        <CountTile label={a.impressions} stat={data.impressions} />
        <CountTile label={a.clicks} stat={data.clicks} />
        <RateTile label={a.acceptance} part={data.accepted.current} whole={data.accepted.current + data.declined.current} />
        <RateTile label={a.cancellation} part={data.cancelled.current} whole={data.requests.current} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <SeriesChart title={a.requests} period={data.period} series={data.requestSeries} />
        <SeriesChart title={a.value} hint={a.valueHint} period={data.period} series={data.valueSeries} money />
        <SeriesChart title={a.newUsers} period={growth.period} series={growth.userSeries} />
        <Funnel data={data} />
        <BreakdownBars title={a.byCategory} rows={data.byCategory.map((row) => ({ ...row, label: t.categories[row.key].plural }))} />
        <BreakdownBars title={a.byCity} rows={data.byCity} />
      </div>

      <div className="mt-5 space-y-5">
        <BreakdownBars title={a.topVendors} rows={data.topVendors} />
        <ListingTable title={a.topListings} rows={data.listings} />
      </div>
    </AdminShell>
  );
}
