import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Badge, bookingRef, DataTable, IconLink, listParams, Person, RowActions, TablePager, TableToolbar, Td, Th, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.disputes, robots: { index: false } };

const PAGE_SIZE = 25;
const TABS = ["open", "resolved"] as const;

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminDisputesPage({ searchParams }: Props) {
  await requirePermission("disputes.manage", "/admin/disputes");
  const d = t.admin.disputeAdmin;
  const sp = await searchParams;
  const tab = TABS.find((x) => x === sp.status) ?? "open";
  const { q, page } = listParams(sp);

  const search: Prisma.DisputeWhereInput = q
    ? {
        OR: [
          { booking: { listing: { title: { contains: q } } } },
          { booking: { listing: { vendor: { displayName: { contains: q } } } } },
          { openedBy: { name: { contains: q } } },
          { bookingId: { endsWith: q.toLowerCase() } },
        ],
      }
    : {};
  const byTab: Record<(typeof TABS)[number], Prisma.DisputeWhereInput> = { open: { outcome: null }, resolved: { outcome: { not: null } } };
  const where = { ...search, ...byTab[tab] };

  const [disputes, total, openCount, resolvedCount] = await Promise.all([
    prisma.dispute.findMany({
      where,
      // Oldest open problem first: it has waited longest.
      orderBy: tab === "open" ? { createdAt: "asc" } : { resolvedAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: {
        id: true,
        bookingId: true,
        createdAt: true,
        outcome: true,
        openedBy: { select: { name: true, email: true } },
        booking: { select: { listing: { select: { title: true, vendor: { select: { displayName: true } } } } } },
      },
    }),
    prisma.dispute.count({ where }),
    prisma.dispute.count({ where: { ...search, ...byTab.open } }),
    prisma.dispute.count({ where: { ...search, ...byTab.resolved } }),
  ]);
  const tabs = [
    { value: "open", label: d.tabs.open, count: openCount },
    { value: "resolved", label: d.tabs.resolved, count: resolvedCount },
  ];

  return (
    <AdminShell active="disputes" description={d.intro}>
      <DataTable
        empty={disputes.length === 0}
        minWidth="min-w-[820px]"
        toolbar={<TableToolbar base="/admin/disputes" current={tab} q={q} tabs={tabs} />}
        head={
          <>
            <Th>{d.colTrip}</Th>
            <Th>{d.colTraveller}</Th>
            <Th>{d.colVendor}</Th>
            <Th>{d.colReported}</Th>
            <Th>{d.colStatus}</Th>
            <Th align="right">{t.admin.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/disputes?${new URLSearchParams({ status: tab, q, page: String(p) })}`} />}
      >
        {disputes.map((dispute) => (
          <Tr key={dispute.id}>
            <Td>
              <Link href={`/admin/disputes/${dispute.id}`} className="block max-w-[15rem] truncate font-medium text-slate-900 hover:text-accent hover:underline">
                {dispute.booking.listing.title}
              </Link>
              <p className="font-mono text-xs text-slate-500">#{bookingRef(dispute.bookingId)}</p>
            </Td>
            <Td>
              <Person name={dispute.openedBy.name} avatar={false} sub={dispute.openedBy.email} />
            </Td>
            <Td>
              <p className="max-w-[10rem] truncate">{dispute.booking.listing.vendor.displayName}</p>
            </Td>
            <Td className="whitespace-nowrap">{formatDate(dispute.createdAt)}</Td>
            <Td className="whitespace-nowrap">
              {dispute.outcome ? (
                <Badge tone={dispute.outcome === "COMPLETED" ? "green" : "red"}>{d.outcomeShort[dispute.outcome]}</Badge>
              ) : (
                <Badge tone="violet">{d.open}</Badge>
              )}
            </Td>
            <Td align="right">
              <RowActions>
                <IconLink href={`/admin/disputes/${dispute.id}`} icon="view" label={t.admin.ui.view} />
              </RowActions>
            </Td>
          </Tr>
        ))}
      </DataTable>
    </AdminShell>
  );
}
