import type { CancelStanding, VendorLevel } from "@prisma/client";
import { t } from "@/lib/strings";
import { LEVEL_LIMITS, LEVEL_ORDER } from "@/lib/vendor-rules";
import { Icon } from "./admin-icons";

const L = t.limits;
const S = t.standing;

// The vendor's level, how many listings they use, and what each level allows.
export function LimitsPanel({ level, used }: { level: VendorLevel; used: number }) {
  const limit = LEVEL_LIMITS[level].listings;
  const percent = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100));
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink">{L.title}</h2>
        <span className="text-sm text-slate-500">{L.levelLine(t.levels[level])}</span>
      </div>
      <p className="mt-3 text-sm font-medium text-ink">{L.usage(used, limit)}</p>
      {limit !== null && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
          <div className={`h-full rounded-full ${percent >= 100 ? "bg-amber-500" : "bg-accent"}`} style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="mt-3 text-sm text-slate-600">{L.howToGrow[level]}</p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[300px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">{L.columns.level}</th>
              <th className="py-2 pr-3 font-semibold">{L.columns.listings}</th>
              <th className="py-2 pr-3 font-semibold">{L.columns.photos}</th>
              <th className="py-2 font-semibold">{L.columns.pdfs}</th>
            </tr>
          </thead>
          <tbody>
            {LEVEL_ORDER.map((row) => {
              const limits = LEVEL_LIMITS[row];
              const mine = row === level;
              return (
                <tr key={row} className={`border-b border-slate-100 last:border-0 ${mine ? "bg-accent-soft/60 font-semibold text-ink" : "text-slate-600"}`}>
                  <td className="py-2 pl-2 pr-3">
                    {t.levels[row]}
                    {mine && <Icon name="check" className="ml-1.5 inline h-4 w-4 text-accent" />}
                  </td>
                  <td className="py-2 pr-3">{limits.listings ?? L.unlimited}</td>
                  <td className="py-2 pr-3">{limits.photos}</td>
                  <td className="py-2">{limits.pdfs}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const TONE: Record<CancelStanding, string> = {
  GOOD: "border-emerald-200 bg-emerald-50 text-emerald-900",
  WARNING: "border-amber-200 bg-amber-50 text-amber-900",
  FINAL_WARNING: "border-orange-200 bg-orange-50 text-orange-900",
  RESTRICTED: "border-red-200 bg-red-50 text-red-900",
  UNDER_REVIEW: "border-red-300 bg-red-100 text-red-950",
};

// The vendor's cancellation record and what it means for them right now.
export function StandingPanel({ standing, recent }: { standing: CancelStanding; recent: number }) {
  return (
    <section className={`rounded-xl border p-5 ${TONE[standing]}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{S.title}</h2>
        <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold">{S.labels[standing]}</span>
      </div>
      <p className="mt-2 text-sm font-medium">{S.recent(recent)}</p>
      <p className="mt-1 text-sm">{S.explain[standing]}</p>
      <p className="mt-3 text-xs opacity-80">
        {S.rules} {S.lifts}
      </p>
    </section>
  );
}
