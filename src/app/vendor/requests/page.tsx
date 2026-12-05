import type { Metadata } from "next";
import Link from "next/link";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { cardClass, pageClass } from "@/components/ui";
import { VendorTabs } from "@/components/vendor-tabs";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";
import { requestsForVendor } from "@/lib/trip-request-queries";
import { requestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.vendor.tabRequests, robots: { index: false } };

const summaryInclude = { category: { select: { key: true } }, location: { select: { name: true } } } as const;

export default async function VendorRequestsPage() {
  const vendor = await requireVendor("/vendor/requests");
  const now = new Date();
  const match = vendor.verificationStatus === "APPROVED" ? await requestsForVendor(vendor) : null;

  const [open, mine] = await Promise.all([
    match
      ? prisma.tripRequest.findMany({
          where: { ...match, status: "OPEN", expiresAt: { gt: now }, offers: { none: { vendorId: vendor.id } } },
          orderBy: { expiresAt: "asc" },
          take: 50,
          include: summaryInclude,
        })
      : [],
    prisma.offer.findMany({
      where: { vendorId: vendor.id },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { request: { include: summaryInclude } },
    }),
  ]);
  const r = t.requests;
  const vr = r.vendor;

  return (
    <div className={`${pageClass} max-w-4xl py-6`}>
      <h1 className="mb-4 text-2xl font-bold">{t.vendor.tabRequests}</h1>
      <VendorTabs active="requests" />
      <p className="mt-4 text-sm text-muted">{vr.intro}</p>

      <h2 className="mt-6 text-lg font-semibold">{vr.open}</h2>
      {!match && <p className="mt-3 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{vr.needsListing}</p>}
      {match && open.length === 0 && <p className="mt-3 text-sm text-muted">{vr.noOpen}</p>}
      <ul className="mt-3 space-y-3">
        {open.map((request) => (
          <li key={request.id} className={cardClass}>
            <TripRequestSummary request={request} state={requestState(request, now)} now={now} />
            <Link href={`/vendor/requests/${request.id}`} className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">
              {vr.sendTitle} →
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-lg font-semibold">{vr.mine}</h2>
      {mine.length === 0 && <p className="mt-3 text-sm text-muted">{vr.noMine}</p>}
      <ul className="mt-3 space-y-3">
        {mine.map((offer) => (
          <li key={offer.id} className={cardClass}>
            <TripRequestSummary request={offer.request} state={requestState(offer.request, now)} now={now} showNote={false} />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm">
              <span>
                {vr.yourOffer}: <span className="font-semibold">{formatPrice(offer.price)}</span> · {r.offerStatus[offer.status]}
              </span>
              <Link href={`/vendor/requests/${offer.requestId}`} className="font-semibold text-accent hover:underline">
                {r.view}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
