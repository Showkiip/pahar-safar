import type { CategoryKey, StayLevel } from "@prisma/client";
import { durationLabel, formatDate, formatPrice } from "@/lib/format";
import { t } from "@/lib/strings";
import { asIdList, requestTitle } from "@/lib/trip-request-queries";
import { TOUR_SERVICES, type RequestState } from "@/lib/trip-requests";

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
  placeNames = {},
}: {
  request: {
    category: { key: CategoryKey };
    location: { name: string };
    places?: unknown;
    services?: unknown;
    stayLevel?: StayLevel | null;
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
  // City names for a complete tour's places, from placeNamesFor().
  placeNames?: Record<string, string>;
}) {
  const r = t.requests;
  const left = state === "OPEN" ? minutesLeft(request.expiresAt, now) : null;
  const isTour = request.category.key === "TOUR_PACKAGE";
  const places = asIdList(request.places).map((id) => placeNames[id]).filter(Boolean);
  const services = asIdList(request.services).filter((x): x is (typeof TOUR_SERVICES)[number] => (TOUR_SERVICES as readonly string[]).includes(x));
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">{requestTitle(request)}</p>
        <RequestStateBadge state={state} />
      </div>
      <p className="mt-1 text-sm">
        {formatDate(request.startDate)} to {formatDate(request.endDate)} · {t.booking.people_n(request.people)}
      </p>
      {isTour && (
        <dl className="mt-1 space-y-0.5 text-sm">
          {places.length > 0 && (
            <div>
              <dt className="inline">{r.placesLabel}: </dt>
              <dd className="inline font-semibold">{places.join(" · ")}</dd>
            </div>
          )}
          {services.length > 0 && (
            <div>
              <dt className="inline">{r.includesLabel}: </dt>
              <dd className="inline font-semibold">{services.map((x) => r.serviceNames[x]).join(", ")}</dd>
            </div>
          )}
          <div>
            <dt className="inline">{r.stayLevel}: </dt>
            <dd className="inline font-semibold">{request.stayLevel ? r.stayLevels[request.stayLevel] : r.stayLevelAny}</dd>
          </div>
        </dl>
      )}
      <p className="mt-1 text-sm">
        {r.budgetLabel}:{" "}
        <span className="font-semibold">{request.budget ? formatPrice(request.budget) : r.noBudget}</span>
      </p>
      {showNote && <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-2 text-sm">{request.note}</p>}
      {left !== null && <p className="mt-2 text-xs text-muted">{r.closesIn(durationLabel(left))}</p>}
    </div>
  );
}
