import type { Metadata } from "next";
import { BreakdownBars, CountTile, Funnel, ListingTable, MoneyTile, RangeChips, RateTile, SeriesChart, StatTile } from "@/components/analytics-panels";
import { pageClass } from "@/components/ui";
import { VendorTabs } from "@/components/vendor-tabs";
import { getAnalytics } from "@/lib/analytics";
import { parseRange, percent } from "@/lib/analytics-core";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.analytics.title, robots: { index: false } };

export default async function VendorAnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const vendor = await requireVendor("/vendor/analytics");
  const range = parseRange((await searchParams).range);
  const a = t.analytics;
  const data = await getAnalytics(range, vendor.id);
  const clickRate = percent(data.clicks.current, data.impressions.current);

  return (
    <div className="-mb-16 bg-gray-100 pb-12">
      <div className={`${pageClass} py-6`}>
        <VendorTabs active="analytics" />
        <h1 className="mb-4 mt-6 text-3xl font-normal text-gray-600">{a.title}</h1>
        <RangeChips base="/vendor/analytics" current={range} />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <CountTile label={a.impressions} stat={data.impressions} />
          <CountTile label={a.clicks} stat={data.clicks} />
          <CountTile label={a.requests} stat={data.requests} />
          <MoneyTile label={a.value} stat={data.value} />
          <StatTile label={a.clickRate} value={clickRate === null ? a.none : `${clickRate}%`} note="" />
          <RateTile label={a.acceptance} part={data.accepted.current} whole={data.accepted.current + data.declined.current} />
          <RateTile label={a.cancellation} part={data.cancelled.current} whole={data.requests.current} />
          <StatTile label={a.rating} value={data.rating.current === null ? a.none : `${data.rating.current.toFixed(1)} ★`} note="" />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <SeriesChart title={a.requests} period={data.period} series={data.requestSeries} />
          <SeriesChart title={a.value} hint={a.valueHint} period={data.period} series={data.valueSeries} money />
          <Funnel data={data} />
          <BreakdownBars title={a.byTier} rows={data.byTier.map((row) => ({ ...row, label: t.tiers[row.key] }))} />
        </div>

        <div className="mt-5">
          <ListingTable title={a.listingPerformance} rows={data.listings} />
        </div>
      </div>
    </div>
  );
}
