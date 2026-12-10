"use client";

import { useState } from "react";
import { t } from "@/lib/strings";

export type ChartPoint = { label: string; tip: string; value: number; display: string };

// One measure per chart. Bars are HTML so they stay sharp at any width, and the
// whole column is the hover and tap target.
export function TimeChart({
  title,
  total,
  hint,
  points,
  max,
  ticks,
}: {
  title: string;
  total: string;
  hint?: string;
  points: ChartPoint[];
  max: number;
  ticks: string[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const a = t.analytics;
  const empty = points.every((p) => p.value === 0);
  const hovered = active === null ? null : points[active];
  const labelEvery = Math.max(1, Math.ceil(points.length / 5));

  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <p className="mt-1 text-2xl font-semibold">{total}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}

      {empty ? (
        <p className="py-16 text-center text-sm text-muted">{a.noData}</p>
      ) : (
        <div className="mt-5 flex gap-2">
          <div className="flex h-40 w-10 flex-none flex-col justify-between text-right text-xs leading-none text-muted" aria-hidden="true">
            {ticks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-40">
              <div className="absolute inset-x-0 top-0 border-t border-line" />
              <div className="absolute inset-x-0 top-1/2 border-t border-line" />
            </div>
            <div
              className="relative flex h-40 items-end gap-[2px] border-b border-gray-400"
              role="img"
              aria-label={`${title}: ${total}`}
              onPointerLeave={() => setActive(null)}
            >
              {points.map((point, i) => (
                <div
                  key={point.tip}
                  className="flex h-full min-w-0 flex-1 items-end"
                  onPointerEnter={() => setActive(i)}
                  onClick={() => setActive(i)}
                >
                  <div
                    className={`w-full rounded-t ${active === i ? "bg-accent-dark" : "bg-accent"}`}
                    style={{ height: point.value ? `max(2px, ${(point.value / max) * 100}%)` : 0 }}
                  />
                </div>
              ))}
              {hovered && active !== null && (
                <div
                  role="status"
                  className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white"
                  style={{
                    left: `${((active + 0.5) / points.length) * 100}%`,
                    transform: `translateX(${active < points.length / 4 ? "0" : active > (points.length * 3) / 4 ? "-100%" : "-50%"})`,
                  }}
                >
                  {hovered.tip}: <span className="font-semibold">{hovered.display}</span>
                </div>
              )}
            </div>
            <div className="mt-1.5 flex gap-[2px] text-xs text-muted" aria-hidden="true">
              {points.map((point, i) => (
                <div key={point.tip} className="relative h-4 min-w-0 flex-1">
                  {(points.length - 1 - i) % labelEvery === 0 && (
                    <span className={"absolute right-0 top-0 whitespace-nowrap"}>{point.label}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!empty && (
        <details className="mt-3 text-sm">
          <summary className="text-xs font-medium text-muted">{a.viewTable}</summary>
          <table className="mt-2 w-full text-left text-xs">
            <thead>
              <tr className="text-muted">
                <th className="py-1 font-medium">{a.period}</th>
                <th className="py-1 text-right font-medium">{title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((point) => (
                <tr key={point.tip}>
                  <td className="py-1">{point.tip}</td>
                  <td className="py-1 text-right">{point.display}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
