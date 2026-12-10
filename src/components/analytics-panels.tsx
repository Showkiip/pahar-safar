import Link from "next/link";
import type { ReactNode } from "react";
import { RANGES, compact, niceCountMax, niceMax, percent, percentChange, type Period, type Range } from "@/lib/analytics-core";
import type { Analytics, Comparison } from "@/lib/analytics";
import { formatPrice } from "@/lib/format";
import { t } from "@/lib/strings";
import { TimeChart } from "./time-chart";
import { chipActive, chipClass, chipIdle } from "./ui";

const a = t.analytics;
const panelClass = "rounded-xl border border-line bg-white p-5 shadow-sm";
const headClass = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

export function RangeChips({ base, current }: { base: string; current: Range }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {RANGES.map((range) => (
        <Link key={range} href={`${base}?range=${range}`} aria-current={range === current ? "true" : undefined} className={`${chipClass} ${range === current ? chipActive : chipIdle}`}>
          {a.ranges[range]}
        </Link>
      ))}
    </div>
  );
}

function deltaText(change: number | null) {
  if (change === null) return a.noPrevious;
  if (change === 0) return a.same;
  return change > 0 ? a.up(change) : a.down(-change);
}

export function StatTile({ label, value, change, note }: { label: string; value: string; change?: number | null; note?: string }) {
  return (
    <div className={panelClass}>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted">{note ?? (change === undefined ? "" : deltaText(change))}</p>
    </div>
  );
}

export function CountTile({ label, stat }: { label: string; stat: Comparison }) {
  return <StatTile label={label} value={stat.current.toLocaleString("en-US")} change={percentChange(stat.current, stat.previous)} />;
}

export function MoneyTile({ label, stat }: { label: string; stat: Comparison }) {
  return <StatTile label={label} value={formatPrice(stat.current)} change={percentChange(stat.current, stat.previous)} note={undefined} />;
}

export function RateTile({ label, part, whole, note }: { label: string; part: number; whole: number; note?: string }) {
  const value = percent(part, whole);
  return <StatTile label={label} value={value === null ? a.none : `${value}%`} note={note ?? ""} />;
}

export function SeriesChart({
  title,
  period,
  series,
  money,
  hint,
}: {
  title: string;
  period: Period;
  series: number[];
  money?: boolean;
  hint?: string;
}) {
  const show = (n: number) => (money ? formatPrice(n) : n.toLocaleString("en-US"));
  const peak = Math.max(...series, 0);
  const max = money ? niceMax(peak) : niceCountMax(peak);
  const total = series.reduce((sum, n) => sum + n, 0);
  return (
    <TimeChart
      title={title}
      total={show(total)}
      hint={hint}
      max={max}
      ticks={[compact(max), compact(max / 2), "0"]}
      points={period.buckets.map((bucket, i) => ({ label: bucket.label, tip: bucket.tip, value: series[i], display: show(series[i]) }))}
    />
  );
}

export function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={panelClass}>
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Bar({ share }: { share: number }) {
  return (
    <div className="mt-1 h-2 rounded-r bg-gray-100">
      <div className="h-full rounded-r bg-accent" style={{ width: `max(2px, ${share * 100}%)` }} />
    </div>
  );
}

export function Funnel({ data }: { data: Analytics }) {
  const stages = [
    { label: a.stages.impressions, value: data.impressions.current },
    { label: a.stages.clicks, value: data.clicks.current },
    { label: a.stages.requests, value: data.requests.current },
    { label: a.stages.accepted, value: data.accepted.current },
    { label: a.stages.completed, value: data.completed },
  ];
  const top = Math.max(...stages.map((s) => s.value), 1);
  return (
    <Panel title={a.funnel} hint={a.funnelHint}>
      <ol className="space-y-3">
        {stages.map((stage, i) => {
          const share = i ? percent(stage.value, stages[i - 1].value) : null;
          return (
            <li key={stage.label} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span>{stage.label}</span>
                <span>
                  <span className="font-semibold">{stage.value.toLocaleString("en-US")}</span>
                  {share !== null && <span className="ml-2 text-xs text-muted">{a.ofPrevious(share)}</span>}
                </span>
              </div>
              <Bar share={stage.value / top} />
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

export function BreakdownBars({ title, rows }: { title: string; rows: { label: string; count: number; value: number }[] }) {
  const top = Math.max(...rows.map((r) => r.count), 1);
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{a.noData}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.label} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate">{row.label}</span>
                <span className="whitespace-nowrap">
                  <span className="font-semibold">{row.count}</span>
                  <span className="ml-2 text-xs text-muted">{formatPrice(row.value)}</span>
                </span>
              </div>
              <Bar share={row.count / top} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function ListingTable({ title, rows }: { title: string; rows: Analytics["listings"] }) {
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{a.noData}</p>
      ) : (
        <div className="-mx-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className={headClass}>{a.listing}</th>
                <th className={headClass}>{a.impressions}</th>
                <th className={headClass}>{a.clicks}</th>
                <th className={headClass}>{a.clickRate}</th>
                <th className={headClass}>{a.requests}</th>
                <th className={headClass}>{a.value}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => {
                const rate = percent(row.clicks, row.impressions);
                return (
                  <tr key={row.title}>
                    <td className="max-w-64 truncate px-3 py-2.5">{row.title}</td>
                    <td className="px-3 py-2.5">{row.impressions.toLocaleString("en-US")}</td>
                    <td className="px-3 py-2.5">{row.clicks.toLocaleString("en-US")}</td>
                    <td className="px-3 py-2.5">{rate === null ? a.none : `${rate}%`}</td>
                    <td className="px-3 py-2.5">{row.requests}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">{formatPrice(row.value)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
