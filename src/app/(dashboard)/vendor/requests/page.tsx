import type { Metadata } from "next";
import { placeNamesFor } from "@/lib/trip-request-queries";
import Link from "next/link";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { Icon } from "@/components/admin-icons";
import { Badge, Callout, Panel, TONE } from "@/components/admin-ui";
import { EmptyState, PageBody, PageHeader } from "@/components/dashboard-ui";
import { btnPrimary, btnSecondary, btnSmall } from "@/components/ui";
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
  const placeNames = await placeNamesFor([...open, ...mine.map((o) => o.request)]);

  return (
    <PageBody width="max-w-5xl">
      <PageHeader title={t.vendor.tabRequests} description={vr.intro} />

      <Panel title={vr.open} actions={match ? <Badge tone="blue">{open.length}</Badge> : undefined} flush>
        {!match ? (
          <div className="p-5"><Callout tone="amber">{vr.needsListing}</Callout></div>
        ) : open.length === 0 ? (
          <EmptyState icon="requests" title={vr.noOpen} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {open.map((request) => (
              <li key={request.id} className="p-5">
                <TripRequestSummary request={request} state={requestState(request, now)} now={now} placeNames={placeNames} />
                <Link href={`/vendor/requests/${request.id}`} className={`${btnPrimary} ${btnSmall} mt-3`}>
                  {vr.openRequest}
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="mt-6">
        <Panel title={vr.mine} actions={<Badge>{mine.length}</Badge>} flush>
          {mine.length === 0 ? (
            <EmptyState icon="requests" title={vr.noMine} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {mine.map((offer) => (
                <li key={offer.id} className="p-5">
                  <TripRequestSummary request={offer.request} state={requestState(offer.request, now)} now={now} showNote={false} placeNames={placeNames} />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      {vr.yourOffer}: <span className="font-semibold">{formatPrice(offer.price)}</span>
                      <Badge tone={TONE.offer[offer.status]}>{r.offerStatus[offer.status]}</Badge>
                    </span>
                    <Link href={`/vendor/requests/${offer.requestId}`} className={`${btnSecondary} ${btnSmall}`}>
                      {r.view}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </PageBody>
  );
}
