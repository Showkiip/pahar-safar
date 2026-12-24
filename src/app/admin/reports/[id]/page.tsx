import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveReport } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, Callout, DefList, Panel, Person } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { canResolveReport } from "@/lib/reports";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.reportAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
const OTHERS_SHOWN = 10;

export default async function AdminReportPage({ params }: Props) {
  const me = await requirePermission("reports.manage", "/admin/reports");
  const { id } = await params;
  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      resolvedBy: { select: { name: true } },
      reporter: { select: { id: true, name: true, email: true, phone: true } },
      listing: { select: { id: true, slug: true, title: true, status: true } },
      vendor: { select: { id: true, displayName: true, verificationStatus: true, user: { select: { suspendedAt: true, deletedAt: true } } } },
    },
  });
  if (!report) notFound();

  const a = t.admin;
  const r = a.reportAdmin;
  // Everything else people reported about this business, newest first.
  const [others, othersTotal] = await Promise.all([
    prisma.report.findMany({
      where: { vendorId: report.vendorId, id: { not: report.id } },
      orderBy: { createdAt: "desc" },
      take: OTHERS_SHOWN,
      select: { id: true, target: true, category: true, createdAt: true, outcome: true, listing: { select: { title: true } } },
    }),
    prisma.report.count({ where: { vendorId: report.vendorId, id: { not: report.id } } }),
  ]);
  const resolvable = canResolveReport(report);
  const noteBox = { label: r.noteLabel, hint: r.noteHint };
  const about = report.target === "LISTING" ? (report.listing?.title ?? r.listingGone) : report.vendor.displayName;
  const link = (href: string, label: string) => (
    <Link key={href} href={href} className="text-accent hover:underline">
      {label}
    </Link>
  );
  const links: ReactNode[] = [];
  if (report.listing && can(me.role, "listings.review")) links.push(link(`/admin/listings/${report.listing.id}`, r.openListing));
  if (report.listing?.status === "LIVE") links.push(link(`/listing/${report.listing.slug}`, r.openPublic));
  if (can(me.role, "vendors.manage")) links.push(link(`/admin/vendors/${report.vendor.id}`, r.openVendor));

  return (
    <AdminShell
      active="reports"
      title={`${r.title}: ${about}`}
      back={{ href: "/admin/reports", label: a.nav.reports }}
      badge={
        report.outcome ? (
          <Badge tone={report.outcome === "ACTION_TAKEN" ? "green" : "gray"}>{r.outcome[report.outcome]}</Badge>
        ) : (
          <Badge tone="violet">{r.open}</Badge>
        )
      }
      description={`${r.targets[report.target]} · ${t.reports.categories[report.category]}`}
      actions={
        resolvable && (
          <>
            <ActionDialog
              action={resolveReport.bind(null, report.id, "ACTION_TAKEN")}
              variant="button"
              icon="check"
              tone="primary"
              label={r.actionTaken}
              title={r.actionTakenTitle}
              body={r.actionTakenBody}
              reason={noteBox}
              confirmLabel={r.actionTaken}
              success={r.resolvedToast}
            />
            <ActionDialog
              action={resolveReport.bind(null, report.id, "NO_ACTION")}
              variant="button"
              icon="undo"
              tone="neutral"
              label={r.noAction}
              title={r.noActionTitle}
              body={r.noActionBody}
              reason={noteBox}
              confirmLabel={r.noAction}
              success={r.resolvedToast}
            />
          </>
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Callout tone="amber" title={r.details}>
            <p className="whitespace-pre-line">{report.details}</p>
            <p className="mt-2 text-xs opacity-80">{r.reportedOn(time.format(report.createdAt))}</p>
          </Callout>

          {report.outcome && (
            <Callout tone="blue" title={r.outcome[report.outcome]}>
              <p className="whitespace-pre-line">{report.note}</p>
              {report.resolvedAt && <p className="mt-2 text-xs opacity-80">{r.resolvedBy(report.resolvedBy?.name ?? "—", time.format(report.resolvedAt))}</p>}
            </Callout>
          )}

          <Panel title={r.others}>
            {others.length === 0 ? (
              <p className="text-sm text-slate-500">{r.noOthers}</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {others.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <Link href={`/admin/reports/${o.id}`} className="font-medium text-slate-900 hover:text-accent hover:underline">
                      {t.reports.categories[o.category]}
                      <span className="font-normal text-slate-500"> · {o.target === "LISTING" ? (o.listing?.title ?? r.listingGone) : r.targets.VENDOR}</span>
                    </Link>
                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      {formatDate(o.createdAt)}
                      {o.outcome ? <Badge tone={o.outcome === "ACTION_TAKEN" ? "green" : "gray"}>{r.outcomeShort[o.outcome]}</Badge> : <Badge tone="violet">{r.open}</Badge>}
                    </span>
                  </li>
                ))}
                {othersTotal > others.length && <li className="py-2 text-xs text-slate-500">{r.othersMore(othersTotal - others.length)}</li>}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={r.vendor}>
            <Person name={report.vendor.displayName} sub={a.verification[report.vendor.verificationStatus]} />
            {report.vendor.user.suspendedAt && <p className="mt-2"><Badge tone="red">{a.userAdmin.suspended}</Badge></p>}
            {report.vendor.user.deletedAt && <p className="mt-2"><Badge tone="gray">{a.userAdmin.selfDeleted}</Badge></p>}
            {links.length > 0 && <div className="mt-4"><DefList stacked items={[[r.goTo, <span key="links" className="flex flex-wrap gap-3">{links}</span>]]} /></div>}
          </Panel>

          <Panel title={r.reporter}>
            <Person
              name={report.reporter.name}
              href={can(me.role, "users.view") ? `/admin/users/${report.reporter.id}` : undefined}
              sub={report.reporter.email ?? report.reporter.phone}
            />
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
