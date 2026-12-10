import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import { AdminShell, FilterChips } from "@/components/admin-shell";
import { Pagination } from "@/components/pagination";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import type { RequestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.admin.nav.requests, robots: { index: false } };

const PAGE_SIZE = 30;
const STATES: RequestState[] = ["OPEN", "EXPIRED", "BOOKED", "CLOSED"];
const headClass = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

// Expired is not stored: it is an open request past its deadline.
function whereFor(state: RequestState, now: Date): Prisma.TripRequestWhereInput {
  if (state === "OPEN") return { status: "OPEN", expiresAt: { gt: now } };
  if (state === "EXPIRED") return { status: "OPEN", expiresAt: { lte: now } };
  return { status: state };
}

export default async function AdminRequestsPage({ searchParams }: Props) {
  await requirePermission("requests.view", "/admin/requests");
  const sp = await searchParams;
  const state = STATES.find((s) => s === sp.status) ?? "OPEN";
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);
  const now = new Date();
  const where = whereFor(state, now);

  const [requests, total, ...counts] = await Promise.all([
    prisma.tripRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        tourist: { select: { name: true } },
        category: { select: { key: true } },
        location: { select: { name: true } },
        offers: { where: { status: { in: ["ACTIVE", "ACCEPTED"] } }, select: { price: true } },
      },
    }),
    prisma.tripRequest.count({ where }),
    ...STATES.map((s) => prisma.tripRequest.count({ where: whereFor(s, now) })),
  ]);
  const r = t.requests;

  return (
    <AdminShell active="requests">
      <FilterChips
        base="/admin/requests"
        current={state}
        options={STATES.map((s, i) => ({ value: s, label: r.states[s], count: counts[i] }))}
      />
      <div className="overflow-hidden border border-gray-300 bg-white">
        {requests.length === 0 ? (
          <p className="py-12 text-center text-muted">{t.admin.empty}</p>
        ) : (
          <table className="w-full table-fixed text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className={headClass}>{r.yourRequest}</th>
                <th className={`${headClass} hidden sm:table-cell`}>{t.admin.tourist}</th>
                <th className={`${headClass} hidden w-36 md:table-cell`}>{r.startDate}</th>
                <th className={`${headClass} hidden w-32 lg:table-cell`}>{r.budgetLabel}</th>
                <th className={`${headClass} w-36`}>{r.offersTitle}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {requests.map((request) => {
                const lowest = request.offers.length ? Math.min(...request.offers.map((o) => o.price)) : null;
                return (
                  <tr key={request.id}>
                    <td className="px-4 py-3">
                      <p className="truncate font-medium">{r.summary(t.categories[request.category.key].name, request.location.name)}</p>
                      <p className="truncate text-xs text-muted" title={request.note}>{request.note}</p>
                    </td>
                    <td className="hidden truncate px-4 py-3 sm:table-cell">{request.tourist.name}</td>
                    <td className="hidden px-4 py-3 md:table-cell">{formatDate(request.startDate)}</td>
                    <td className="hidden px-4 py-3 lg:table-cell">{request.budget ? formatPrice(request.budget) : "-"}</td>
                    <td className="px-4 py-3">
                      {request.offers.length}
                      {lowest !== null && <span className="text-xs text-muted"> · {formatPrice(lowest)}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/requests?${new URLSearchParams({ status: state, page: String(p) })}`}
      />
    </AdminShell>
  );
}
