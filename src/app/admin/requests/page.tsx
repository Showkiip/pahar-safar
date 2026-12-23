import type { Prisma } from "@prisma/client";
import { requestTitle } from "@/lib/trip-request-queries";
import type { Metadata } from "next";
import Link from "next/link";
import { adminCloseTripRequest } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { requestState, type RequestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.admin.nav.requests, robots: { index: false } };

const PAGE_SIZE = 25;
const STATES: RequestState[] = ["OPEN", "EXPIRED", "BOOKED", "CLOSED"];

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

// Expired is not stored: it is an open request past its deadline.
function whereFor(state: RequestState, now: Date): Prisma.TripRequestWhereInput {
  if (state === "OPEN") return { status: "OPEN", expiresAt: { gt: now } };
  if (state === "EXPIRED") return { status: "OPEN", expiresAt: { lte: now } };
  return { status: state };
}

export default async function AdminRequestsPage({ searchParams }: Props) {
  const me = await requirePermission("requests.view", "/admin/requests");
  const canClose = can(me.role, "requests.manage");
  const a = t.admin;
  const ar = a.requestAdmin;
  const r = t.requests;
  const sp = await searchParams;
  const state = STATES.find((s) => s === sp.status) ?? "OPEN";
  const { q, page } = listParams(sp);
  const now = new Date();

  const search: Prisma.TripRequestWhereInput = q
    ? { OR: [{ note: { contains: q } }, { location: { name: { contains: q } } }, { tourist: { name: { contains: q } } }, { tourist: { email: { contains: q } } }] }
    : {};
  const where: Prisma.TripRequestWhereInput = { AND: [whereFor(state, now), search] };

  const [requests, total, ...counts] = await Promise.all([
    prisma.tripRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        tourist: { select: { name: true, email: true } },
        category: { select: { key: true } },
        location: { select: { name: true } },
        offers: { where: { status: { in: ["ACTIVE", "ACCEPTED"] } }, select: { price: true } },
      },
    }),
    prisma.tripRequest.count({ where }),
    ...STATES.map((s) => prisma.tripRequest.count({ where: { AND: [whereFor(s, now), search] } })),
  ]);

  return (
    <AdminShell active="requests">
      <DataTable
        empty={requests.length === 0}
        minWidth="min-w-[900px]"
        toolbar={<TableToolbar base="/admin/requests" current={state} q={q} tabs={STATES.map((s, i) => ({ value: s, label: r.states[s], count: counts[i] }))} />}
        head={
          <>
            <Th>{ar.title}</Th>
            <Th>{a.tourist}</Th>
            <Th>{r.startDate}</Th>
            <Th align="right">{ar.budget}</Th>
            <Th>{ar.offers}</Th>
            <Th>{a.users.status}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/requests?${new URLSearchParams({ status: state, q, page: String(p) })}`} />}
      >
        {requests.map((request) => {
          const lowest = request.offers.length ? Math.min(...request.offers.map((o) => o.price)) : null;
          const rowState = requestState(request, now);
          return (
            <Tr key={request.id}>
              <Td>
                <Link href={`/admin/requests/${request.id}`} className="block max-w-xs truncate font-medium text-slate-900 hover:text-accent hover:underline">
                  {requestTitle(request)}
                </Link>
                <p className="max-w-xs truncate text-xs text-slate-500" title={request.note}>
                  {request.note}
                </p>
              </Td>
              <Td>
                <Person name={request.tourist.name} avatar={false} sub={request.tourist.email} />
              </Td>
              <Td className="whitespace-nowrap">{formatDate(request.startDate)}</Td>
              <Td align="right" className="whitespace-nowrap">
                {request.budget ? formatPrice(request.budget) : a.ui.none}
              </Td>
              <Td className="whitespace-nowrap">
                <span className="font-semibold text-slate-900">{request.offers.length}</span>
                {lowest !== null && (
                  <span className="text-xs text-slate-500">
                    {" "}
                    · {ar.lowest} {formatPrice(lowest)}
                  </span>
                )}
              </Td>
              <Td>
                <Badge tone={TONE.request[rowState]}>{r.states[rowState]}</Badge>
              </Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/admin/requests/${request.id}`} icon="view" label={a.ui.view} />
                  {canClose && request.status === "OPEN" && (
                    <ActionDialog
                      action={adminCloseTripRequest.bind(null, request.id)}
                      icon="ban"
                      tone="danger"
                      label={ar.close}
                      title={ar.closeTitle}
                      body={ar.closeBody}
                      reason
                      success={ar.closed}
                    />
                  )}
                </RowActions>
              </Td>
            </Tr>
          );
        })}
      </DataTable>
    </AdminShell>
  );
}
