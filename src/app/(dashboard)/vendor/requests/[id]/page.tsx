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
import { cityPathOf, listingsForRequest, requestsForVendor, startingPricesFor } from "@/lib/trip-request-queries";
import { acceptsOffers, NOTE_MIN, OFFER_NOTE_MAX, requestState, typicalRange } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.vendor.tabRequests, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function VendorRequestPage({ params }: Props) {
  const { id } = await params;
  const vendor = await requireVendor(`/vendor/requests/${id}`);

  // A vendor sees a request only if it matches one of their live listings, or they
  // already offered on it. The tourist's name and phone stay hidden.
  const match = vendor.verificationStatus === "APPROVED" ? await requestsForVendor(vendor) : null;
  const visible = [{ offers: { some: { vendorId: vendor.id } } }, ...(match ? [match] : [])];
  const request = await prisma.tripRequest.findFirst({
    where: { id, OR: visible },
    include: {
      category: { select: { key: true } },
      location: { select: { name: true, path: true } },
      offers: { where: { vendorId: vendor.id } },
    },
  });
  if (!request) notFound();

  const r = t.requests;
  const vr = r.vendor;
  const now = new Date();
  const state = requestState(request, now);
  const mine = request.offers[0] ?? null;
  const cityPath = cityPathOf(request.location.path) ?? request.location.path;

  const [listings, prices] = await Promise.all([
    prisma.listing.findMany({
      where: { vendorId: vendor.id, ...listingsForRequest(request.categoryId, cityPath) },
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
    startingPricesFor(request.categoryId, cityPath),
  ]);
  const units = isActiveCategory(request.category.key)
    ? billableUnits(request.category.key, toDateString(request.startDate), toDateString(request.endDate))
    : 0;
  const range = typicalRange(prices, units);
  const canOffer = acceptsOffers(request, now) && listings.length > 0 && (!mine || mine.status === "ACTIVE" || mine.status === "WITHDRAWN");

  return (
    <PageBody width="max-w-4xl">
      <PageHeader back={{ href: "/vendor/requests", label: t.vendor.tabRequests }} title={r.summary(t.categories[request.category.key].name, request.location.name)} />

      <section className={`${cardClass} mb-5`}>
        <TripRequestSummary request={request} state={state} now={now} />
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
          {mine.status === "ACCEPTED" && (
            <p className="mt-3 text-sm text-green-800">
              {vr.won}{" "}
              <Link href="/vendor/bookings" className="font-semibold underline">{t.vendor.tabBookings}</Link>
            </p>
          )}
          {mine.status === "DECLINED" && <p className="mt-3 text-sm text-muted">{vr.lost}</p>}
          {(mine.status === "ACTIVE" || mine.status === "ACCEPTED") && (
            <div className="mt-3 flex flex-wrap gap-2">
              <MessageButton kind="OFFER" refId={mine.id} />
              {mine.status === "ACTIVE" && request.status === "OPEN" && (
                <ActionButton action={withdrawOffer.bind(null, mine.id)}>{vr.withdraw}</ActionButton>
              )}
            </div>
          )}
        </section>
      )}

      {canOffer && (
        <section className={`${cardClass} mb-5`}>
          <h2 className="mb-3 font-semibold">{mine?.status === "ACTIVE" ? vr.editTitle : vr.sendTitle}</h2>
          <ActionForm action={sendOffer.bind(null, request.id)} className="space-y-4">
            <SelectInput
              name="listingId"
              label={vr.listing}
              mark="required"
              defaultValue={mine?.listingId ?? (listings.length === 1 ? listings[0].id : "")}
              placeholder={listings.length === 1 ? undefined : t.wizard.select}
              options={listings.map((l) => ({ value: l.id, label: l.title }))}
            />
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
            <SubmitButton>{mine?.status === "ACTIVE" ? vr.update : vr.send}</SubmitButton>
          </ActionForm>
        </section>
      )}
      {!canOffer && !mine && <p className="mt-4 text-sm text-muted">{state === "OPEN" ? vr.needsListing : r.closed}</p>}
    </PageBody>
  );
}
