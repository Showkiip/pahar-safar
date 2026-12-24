import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TablePager, TableToolbar, Td, Th, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.reports, robots: { index: false } };

const PAGE_SIZE = 25;
const TABS = ["open", "resolved"] as const;

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminReportsPage({ searchParams }: Props) {
  await requirePermission("reports.manage", "/admin/reports");
  const r = t.admin.reportAdmin;
  const sp = await searchParams;
  const tab = TABS.find((x) => x === sp.status) ?? "open";
  const { q, page } = listParams(sp);

  const search: Prisma.ReportWhereInput = q
    ? {
        OR: [
          { listing: { title: { contains: q } } },
          { vendor: { displayName: { contains: q } } },
          { reporter: { name: { contains: q } } },
          { details: { contains: q } },
        ],
      }
    : {};
  const byTab: Record<(typeof TABS)[number], Prisma.ReportWhereInput> = { open: { resolvedAt: null }, resolved: { resolvedAt: { not: null } } };
  const where = { ...search, ...byTab[tab] };

  const [reports, total, openCount, resolvedCount] = await Promise.all([
    prisma.report.findMany({
      where,
      // Oldest open report first: it has waited longest.
      orderBy: tab === "open" ? { createdAt: "asc" } : { resolvedAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      select: {
        id: true,
        target: true,
        category: true,
        createdAt: true,
        outcome: true,
        reporter: { select: { name: true, email: true } },
        listing: { select: { title: true } },
        vendor: { select: { displayName: true } },
      },
    }),
    prisma.report.count({ where }),
    prisma.report.count({ where: { ...search, ...byTab.open } }),
    prisma.report.count({ where: { ...search, ...byTab.resolved } }),
  ]);
  const tabs = [
    { value: "open", label: r.tabs.open, count: openCount },
    { value: "resolved", label: r.tabs.resolved, count: resolvedCount },
  ];

  return (
    <AdminShell active="reports" description={r.intro}>
      <DataTable
        empty={reports.length === 0}
        minWidth="min-w-[820px]"
        toolbar={<TableToolbar base="/admin/reports" current={tab} q={q} tabs={tabs} />}
        head={
          <>
            <Th>{r.colAbout}</Th>
            <Th>{r.colCategory}</Th>
            <Th>{r.colReporter}</Th>
            <Th>{r.colReported}</Th>
            <Th>{r.colStatus}</Th>
            <Th align="right">{t.admin.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/reports?${new URLSearchParams({ status: tab, q, page: String(p) })}`} />}
      >
        {reports.map((report) => (
          <Tr key={report.id}>
            <Td>
              <Link href={`/admin/reports/${report.id}`} className="block max-w-[14rem] truncate font-medium text-slate-900 hover:text-accent hover:underline">
                {report.target === "LISTING" ? (report.listing?.title ?? r.listingGone) : report.vendor.displayName}
              </Link>
              <p className="text-xs text-slate-500">
                {r.targets[report.target]}
                {report.target === "LISTING" && ` · ${report.vendor.displayName}`}
              </p>
            </Td>
            <Td>{t.reports.categories[report.category]}</Td>
            <Td>
              <Person name={report.reporter.name} avatar={false} sub={report.reporter.email} />
            </Td>
            <Td className="whitespace-nowrap">{formatDate(report.createdAt)}</Td>
            <Td className="whitespace-nowrap">
              {report.outcome ? (
                <Badge tone={report.outcome === "ACTION_TAKEN" ? "green" : "gray"}>{r.outcomeShort[report.outcome]}</Badge>
              ) : (
                <Badge tone="violet">{r.open}</Badge>
              )}
            </Td>
            <Td align="right">
              <RowActions>
                <IconLink href={`/admin/reports/${report.id}`} icon="view" label={t.admin.ui.view} />
              </RowActions>
            </Td>
          </Tr>
        ))}
      </DataTable>
    </AdminShell>
  );
}
