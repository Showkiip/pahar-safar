import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sendOffer, withdrawOffer } from "@/actions/trip-request";
import { ActionButton, ActionForm, SelectInput, SubmitButton, TextArea, TextInput } from "@/components/form";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { cardClass } from "@/components/ui";
import { billableUnits, isActiveCategory } from "@/lib/categories";
import { prisma } from "@/lib/db";
import { formatPrice, toDateString } from "@/lib/format";
import { requireVendor } from "@/lib/session";
import { MessageButton } from "@/components/message-button";
import { t } from "@/lib/strings";
import {
  cityPathOf,
  listingsForRequest,
  placeNamesFor,
  requestsForVendor,
  requestTitle,
  startingPricesFor,
} from "@/lib/trip-request-queries";
import {
  acceptsOffers,
  DAILY_OFFERS,
  ITINERARY_MAX,
  offersLeftToday,
  NOTE_MIN,
  OFFER_NOTE_MAX,
  requestState,
  typicalRange,
} from "@/lib/trip-requests";
import { RequestQuestions } from "@/components/request-questions";
import { requestChatRef } from "@/lib/chat";
import { asStoredItinerary, itineraryPath } from "@/lib/itinerary-file";
import { FileInput } from "@/components/photo-picker";
import { ItineraryPdfLink } from "@/components/itinerary-pdf-link";
import { Callout } from "@/components/admin-ui";
import { dailyOffersMessage, offersSentToday } from "@/lib/trip-request-service";

export const metadata: Metadata = { title: t.vendor.tabRequests, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function VendorRequestPage({ params }: Props) {
  const { id } = await params;
  const vendor = await requireVendor(`/vendor/requests/${id}`);

  // A vendor sees a request if it fits their kind of business or one of their live
  // listings, or they already offered on it. The tourist's name and phone stay hidden.
  const match = vendor.verificationStatus === "APPROVED" ? await requestsForVendor(vendor) : null;
  const visible = [{ offers: { some: { vendorId: vendor.id } } }, ...(match ? [match] : [])];
  const request = await prisma.tripRequest.findFirst({
    where: { id, OR: visible },
    include: {
      category: { select: { key: true } },
      location: { select: { name: true, path: true } },
      offers: { where: { vendorId: vendor.id }, include: { listing: { select: { status: true } } } },
      questions: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!request) notFound();

  const r = t.requests;
  const vr = r.vendor;
  const now = new Date();
  const state = requestState(request, now);
  const mine = request.offers[0] ?? null;
  const cityPath = cityPathOf(request.location.path) ?? request.location.path;

  const isTour = request.category.key === "TOUR_PACKAGE";
  const [listings, prices, placeNames, sentToday] = await Promise.all([
    prisma.listing.findMany({
      where: { vendorId: vendor.id, ...listingsForRequest(request.categoryId, cityPath) },
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    startingPricesFor(request.categoryId, cityPath),
    placeNamesFor([request]),
    offersSentToday(vendor.id, new Date()),
  ]);
  const units = isActiveCategory(request.category.key)
    ? billableUnits(request.category.key, toDateString(request.startDate), toDateString(request.endDate))
    : 0;
  const range = typicalRange(prices, units);
  const approved = vendor.verificationStatus === "APPROVED";
  const open = acceptsOffers(request, now);
  const canOffer = approved && open && (!mine || mine.status === "ACTIVE" || mine.status === "WITHDRAWN");
  // Only a first offer on a request counts towards the daily limit.
  const left = offersLeftToday(vendor.level, sentToday);
  const dailyLimit = DAILY_OFFERS[vendor.level];
  const outOfOffers = !mine && left === 0;
  const minePdf = mine ? asStoredItinerary(mine.itineraryFile) : null;
  const mineListing = mine && mine.listing.status !== "CUSTOM" ? mine.listingId : "";

  return (
    <PageBody width="max-w-4xl">
      <PageHeader back={{ href: "/vendor/requests", label: t.vendor.tabRequests }} title={requestTitle(request)} />

      <section className={`${cardClass} mb-5`}>
        <TripRequestSummary request={request} state={state} now={now} placeNames={placeNames} />
        {range && <p className="mt-2 text-xs text-muted">{r.typical(formatPrice(range.low), formatPrice(range.high))}</p>}
        <p className="mt-2 text-xs text-muted">{vr.contactHidden}</p>
      </section>

      {mine && (
        <section className={`${cardClass} mb-5`}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold">{vr.yourOffer}</h2>
            <span className="text-xs font-semibold text-muted">{r.offerStatus[mine.status]}</span>
          </div>
          <p className="mt-1 text-xl font-bold">{formatPrice(mine.price)}</p>
          <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-2 text-sm">{mine.note}</p>
          {mine.itinerary && (
            <details className="mt-2 rounded border border-slate-200 p-3 text-sm">
              <summary className="font-semibold">{r.itineraryLabel}</summary>
              <p className="mt-2 whitespace-pre-line leading-6">{mine.itinerary}</p>
            </details>
          )}
          {minePdf && <ItineraryPdfLink href={itineraryPath(mine.id)} name={minePdf.name} />}
          {mine.status === "ACCEPTED" && (
            <p className="mt-3 text-sm text-green-800">
              {vr.won}{" "}
              <Link href="/vendor/bookings" className="font-semibold underline">
                {t.vendor.tabBookings}
              </Link>
            </p>
          )}
          {mine.status === "DECLINED" && <p className="mt-3 text-sm text-muted">{vr.lost}</p>}
          {(mine.status === "ACTIVE" || mine.status === "ACCEPTED") && (
            <div className="mt-3 flex flex-wrap gap-2">
              <MessageButton kind="REQUEST" refId={requestChatRef(request.id, vendor.id)} />
              {mine.status === "ACTIVE" && request.status === "OPEN" && (
                <ActionButton action={withdrawOffer.bind(null, mine.id)}>{vr.withdraw}</ActionButton>
              )}
            </div>
          )}
        </section>
      )}

      <RequestQuestions
        questions={request.questions}
        viewer={{ as: "vendor", vendorId: vendor.id }}
        requestId={request.id}
        canAsk={false}
      />

      {canOffer && (!mine || mine.status === "WITHDRAWN") && (
        <section className={`${cardClass} mb-5 flex flex-wrap items-center justify-between gap-3`}>
          <p className="text-sm text-muted">{vr.chatHint}</p>
          <MessageButton kind="REQUEST" refId={requestChatRef(request.id, vendor.id)} label={t.chat.messageTraveller} />
        </section>
      )}

      {canOffer && (
        <section className={`${cardClass} mb-5`}>
          <h2 className="mb-3 font-semibold">{mine?.status === "ACTIVE" ? vr.editTitle : vr.sendTitle}</h2>
          {outOfOffers ? (
            <Callout tone="amber">{dailyOffersMessage(vendor.level)}</Callout>
          ) : (
            <ActionForm action={sendOffer.bind(null, request.id)} className="space-y-4">
              {!mine && left !== null && dailyLimit !== null && <p className="text-sm text-muted">{vr.offersLeft(left, dailyLimit)}</p>}
              {!isTour && listings.length > 0 && (
                <SelectInput
                  name="listingId"
                  label={vr.listing}
                  hint={vr.listingHint}
                  mark="optional"
                  defaultValue={mine ? mineListing : listings.length === 1 ? listings[0].id : ""}
                  options={[...listings.map((l) => ({ value: l.id, label: l.title })), { value: "", label: vr.customOption }]}
                />
              )}
              <TextInput
                name="price"
                label={vr.price}
                hint={vr.priceHint}
                mark="required"
                digitsOnly
                maxLength={9}
                defaultValue={mine ? String(mine.price) : ""}
              />
              <TextArea
                name="note"
                label={vr.note}
                hint={vr.noteHint}
                mark="required"
                rows={4}
                minLength={NOTE_MIN}
                maxLength={OFFER_NOTE_MAX}
                counter="charCount"
                defaultValue={mine?.note ?? ""}
              />
              {isTour && (
                <>
                  <TextArea
                    name="itinerary"
                    label={vr.itinerary}
                    hint={vr.itineraryHintOrPdf}
                    placeholder={vr.itineraryPlaceholder}
                    rows={8}
                    maxLength={ITINERARY_MAX}
                    counter="charCount"
                    defaultValue={mine?.itinerary ?? ""}
                  />
                  {minePdf && (
                    <div className="flex flex-wrap items-center gap-3 rounded border border-slate-200 p-3 text-sm">
                      <a href={itineraryPath(mine!.id)} target="_blank" rel="noopener" className="font-semibold text-accent hover:underline">
                        {vr.pdfCurrent(minePdf.name)}
                      </a>
                      <label className="flex items-center gap-2 text-muted">
                        <input type="checkbox" name="removeItineraryPdf" value="1" />
                        {vr.pdfRemove}
                      </label>
                    </div>
                  )}
                  <FileInput name="itineraryPdf" label={minePdf ? vr.pdfReplace : vr.pdfLabel} hint={vr.pdfHint} accept="application/pdf" />
                </>
              )}
              <SubmitButton>{mine?.status === "ACTIVE" ? vr.update : vr.send}</SubmitButton>
            </ActionForm>
          )}
        </section>
      )}
      {!canOffer && !mine && <p className="mt-4 text-sm text-muted">{!approved ? vr.needsListing : r.closed}</p>}
    </PageBody>
  );
}
