import type { OfferStatus } from "@prisma/client";
import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acceptOffer, closeTripRequest } from "@/actions/trip-request";
import { ActionButton } from "@/components/form";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { btnPrimary, cardClass } from "@/components/ui";
import { billableUnits, isActiveCategory } from "@/lib/categories";
import { prisma } from "@/lib/db";
import { durationLabel, formatPrice, toDateString } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { MessageButton } from "@/components/message-button";
import { requestChatRef } from "@/lib/chat";
import { asStoredItinerary, itineraryPath } from "@/lib/itinerary-file";
import { ItineraryPdfLink } from "@/components/itinerary-pdf-link";
import { t } from "@/lib/strings";
import { cityPathOf, placeNamesFor, startingPricesFor } from "@/lib/trip-request-queries";
import { RequestQuestions } from "@/components/request-questions";
import { canAcceptOffers, requestState, typicalRange } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.requests.yourRequest, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const ORDER: Record<OfferStatus, number> = { ACCEPTED: 0, ACTIVE: 1, DECLINED: 2, WITHDRAWN: 3 };

export default async function TripRequestPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/requests/${id}`);
  const request = await prisma.tripRequest.findFirst({
    where: { id, touristId: user.id },
    include: {
      category: { select: { key: true } },
      location: { select: { name: true, path: true } },
      offers: {
        where: { status: { not: "WITHDRAWN" } },
        orderBy: { price: "asc" },
        include: {
          vendor: { select: { displayName: true, level: true, avgResponseMins: true } },
          listing: { select: { title: true, slug: true, ratingAvg: true, reviewCount: true, status: true } },
        },
      },
      questions: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!request) notFound();

  const r = t.requests;
  const now = new Date();
  const state = requestState(request, now);
  const acceptable = canAcceptOffers(request, now);
  const offers = [...request.offers].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  const cityPath = cityPathOf(request.location.path) ?? request.location.path;
  const units = isActiveCategory(request.category.key)
    ? billableUnits(request.category.key, toDateString(request.startDate), toDateString(request.endDate))
    : 0;
  const [prices, placeNames] = await Promise.all([startingPricesFor(request.categoryId, cityPath), placeNamesFor([request])]);
  const range = typicalRange(prices, units);

  return (
    <PageBody width="max-w-4xl">
      <PageHeader back={{ href: "/requests", label: r.backToList }} title={r.yourRequest} />

      <section className={`${cardClass} mb-5`}>
        <TripRequestSummary request={request} state={state} now={now} placeNames={placeNames} />
        {range && <p className="mt-2 text-xs text-muted">{r.typical(formatPrice(range.low), formatPrice(range.high))}</p>}
        {request.status === "OPEN" && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-2 text-xs text-muted">{r.closeNote}</p>
            <ActionButton action={closeTripRequest.bind(null, request.id)}>{r.close}</ActionButton>
          </div>
        )}
      </section>

      {request.status === "BOOKED" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-green-50 p-4 text-sm text-green-900">
          <span>{r.booked}</span>
          <Link href="/bookings" className={btnPrimary}>{r.goToBookings}</Link>
        </div>
      )}

      <RequestQuestions questions={request.questions} viewer={{ as: "tourist" }} requestId={request.id} canAsk={false} />

      <h2 className="mt-8 text-lg font-semibold">
        {r.offersTitle} ({offers.length})
      </h2>
      {offers.length === 0 && <p className="mt-3 text-sm text-muted">{state === "OPEN" ? r.noOffers : r.closed}</p>}
      {acceptable && offers.some((o) => o.status === "ACTIVE") && <p className="mt-2 text-xs text-muted">{r.acceptNote}</p>}

      <ul className="mt-4 space-y-3">
        {offers.map((offer) => (
          <li key={offer.id} className={`${cardClass} ${offer.status === "ACCEPTED" ? "border-accent" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{offer.vendor.displayName}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {t.levels[offer.vendor.level]}
                  {offer.listing.status !== "CUSTOM" && offer.listing.reviewCount > 0 &&
                    ` · ★ ${offer.listing.ratingAvg.toFixed(1)} (${t.listing.reviewCount(offer.listing.reviewCount)})`}
                  {offer.vendor.avgResponseMins !== null && ` · ${r.respondsIn(durationLabel(offer.vendor.avgResponseMins))}`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold">{formatPrice(offer.price)}</p>
                {offer.status !== "ACTIVE" && <p className="text-xs font-semibold text-muted">{r.offerStatus[offer.status]}</p>}
              </div>
            </div>
            <p className="mt-2 text-sm">
              {offer.listing.status === "CUSTOM" ? (
                <span className="text-muted">{r.customOffer}</span>
              ) : (
                <>
                  {r.forListing}:{" "}
                  <Link href={`/listing/${offer.listing.slug}`} className="text-accent hover:underline">
                    {offer.listing.title}
                  </Link>
                </>
              )}
            </p>
            <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-2 text-sm">{offer.note}</p>
            {offer.itinerary && (
              <details className="mt-2 rounded border border-slate-200 p-3 text-sm" open={offers.length <= 2}>
                <summary className="font-semibold">{r.itineraryLabel}</summary>
                <p className="mt-2 whitespace-pre-line leading-6">{offer.itinerary}</p>
              </details>
            )}
            {asStoredItinerary(offer.itineraryFile) && (
              <ItineraryPdfLink href={itineraryPath(offer.id)} name={asStoredItinerary(offer.itineraryFile)!.name} />
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {acceptable && offer.status === "ACTIVE" && (offer.listing.status === "LIVE" || offer.listing.status === "CUSTOM") && (
                <ActionButton action={acceptOffer.bind(null, offer.id)} variant="primary">{r.accept}</ActionButton>
              )}
              {(offer.status === "ACTIVE" || offer.status === "ACCEPTED") && <MessageButton kind="REQUEST" refId={requestChatRef(request.id, offer.vendorId)} />}
            </div>
          </li>
        ))}
      </ul>
    </PageBody>
  );
}
