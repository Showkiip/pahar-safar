import type { Metadata } from "next";
import { placeNamesFor } from "@/lib/trip-request-queries";
import Link from "next/link";
import { Icon } from "@/components/admin-icons";
import { EmptyState, PageBody, PageHeader } from "@/components/dashboard-ui";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { btnPrimary, btnSecondary, btnSmall, cardClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { requestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.requests.title, robots: { index: false } };

export default async function TripRequestsPage() {
  const user = await requireUser("/requests");
  const requests = await prisma.tripRequest.findMany({
    where: { touristId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      category: { select: { key: true } },
      location: { select: { name: true } },
      _count: { select: { offers: { where: { status: { in: ["ACTIVE", "ACCEPTED"] } } } } },
    },
  });
  const r = t.requests;
  const now = new Date();
  const placeNames = await placeNamesFor(requests);

  return (
    <PageBody width="max-w-5xl">
      <PageHeader
        title={r.title}
        description={r.intro}
        actions={
          <Link href="/requests/new" className={btnPrimary}>
            <Icon name="plus" className="h-4 w-4" />
            {r.post}
          </Link>
        }
      />
      {requests.length === 0 && (
        <div className={cardClass}>
          <EmptyState icon="requests" title={r.empty} action={<Link href="/requests/new" className={btnPrimary}>{r.post}</Link>} />
        </div>
      )}
      <ul className="space-y-4">
        {requests.map((request) => (
          <li key={request.id} className={cardClass}>
            <TripRequestSummary request={request} state={requestState(request, now)} now={now} showNote={false} placeNames={placeNames} />
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-4 py-3">
              <span className="text-sm font-semibold">{r.offersCount(request._count.offers)}</span>
              <Link href={`/requests/${request.id}`} className={`${btnSecondary} ${btnSmall}`}>
                {r.view}
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </PageBody>
  );
}
