import type { CategoryKey } from "@prisma/client";
import { durationLabel, formatDate, formatPrice } from "@/lib/format";
import { t } from "@/lib/strings";
import type { RequestState } from "@/lib/trip-requests";

const STATE_CLASS: Record<RequestState, string> = {
  OPEN: "bg-accent-soft text-accent-dark",
  EXPIRED: "bg-gray-100 text-muted",
  BOOKED: "bg-green-50 text-green-800",
  CLOSED: "bg-gray-100 text-muted",
};

export function RequestStateBadge({ state }: { state: RequestState }) {
  return (
    <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${STATE_CLASS[state]}`}>
      {t.requests.states[state]}
    </span>
  );
}

// Minutes left until new offers stop, or null once they have.
export function minutesLeft(expiresAt: Date, now: Date) {
  const mins = (expiresAt.getTime() - now.getTime()) / 60_000;
  return mins > 0 ? mins : null;
}

export function TripRequestSummary({
  request,
  state,
  now,
  showNote = true,
}: {
  request: {
    category: { key: CategoryKey };
    location: { name: string };
    startDate: Date;
    endDate: Date;
    people: number;
    budget: number | null;
    note: string;
    expiresAt: Date;
  };
  state: RequestState;
  now: Date;
  showNote?: boolean;
}) {
  const r = t.requests;
  const left = state === "OPEN" ? minutesLeft(request.expiresAt, now) : null;
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">{r.summary(t.categories[request.category.key].name, request.location.name)}</p>
        <RequestStateBadge state={state} />
      </div>
      <p className="mt-1 text-sm">
        {formatDate(request.startDate)} to {formatDate(request.endDate)} · {t.booking.people_n(request.people)}
      </p>
      <p className="mt-1 text-sm">
        {r.budgetLabel}:{" "}
        <span className="font-semibold">{request.budget ? formatPrice(request.budget) : r.noBudget}</span>
      </p>
      {showNote && <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-2 text-sm">{request.note}</p>}
      {left !== null && <p className="mt-2 text-xs text-muted">{r.closesIn(durationLabel(left))}</p>}
    </div>
  );
}
