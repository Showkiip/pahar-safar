import type { Metadata } from "next";
import Link from "next/link";
import { AccountNav } from "@/components/account-nav";
import { TripRequestSummary } from "@/components/trip-request-summary";
import { btnPrimary, cardClass, pageClass } from "@/components/ui";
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

  return (
    <div className={`${pageClass} max-w-3xl py-6`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{r.title}</h1>
        <Link href="/requests/new" className={btnPrimary}>{r.post}</Link>
      </div>
      <AccountNav active="requests" role={user.role} />
      <p className="mt-4 text-sm text-muted">{r.intro}</p>
      {requests.length === 0 && <p className="py-16 text-center text-muted">{r.empty}</p>}
      <ul className="mt-6 space-y-4">
        {requests.map((request) => (
          <li key={request.id} className={cardClass}>
            <TripRequestSummary request={request} state={requestState(request, now)} now={now} showNote={false} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{r.offersCount(request._count.offers)}</span>
              <Link href={`/requests/${request.id}`} className="text-sm font-semibold text-accent hover:underline">
                {r.view}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
