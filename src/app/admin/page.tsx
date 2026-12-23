import type { BookingStatus, VerificationStatus } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { BreakdownBars, SeriesChart } from "@/components/analytics-panels";
import { btnSecondary } from "@/components/ui";
import { percentChange } from "@/lib/analytics-core";
import { getAnalytics, getGrowth, type Comparison } from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.title, robots: { index: false } };

const STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "DISPUTED", "COMPLETED", "CANCELLED"];
const STATUS_COLORS: Record<BookingStatus, { bar: string; pill: string }> = {
  REQUESTED: { bar: "bg-amber-400", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  CONFIRMED: { bar: "bg-sky-500", pill: "bg-sky-50 text-sky-800 ring-sky-200" },
  COMPLETED: { bar: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  CANCELLED: { bar: "bg-slate-300", pill: "bg-slate-100 text-slate-700 ring-slate-200" },
  DISPUTED: { bar: "bg-violet-500", pill: "bg-violet-50 text-violet-800 ring-violet-200" },
};
const KYC_PILL: Record<VerificationStatus, string> = {
  UNSUBMITTED: "bg-slate-100 text-slate-700 ring-slate-200",
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-800 ring-red-200",
};

const d = t.admin.dash;
const panel = "rounded-xl border border-line bg-white p-5 shadow-sm";

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>{children}</span>;
}

function PanelHead({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-semibold">{title}</h2>
      {href && (
        <Link href={href} className="text-sm font-medium text-accent hover:underline">
          {d.viewAll}
        </Link>
      )}
    </div>
  );
}

function Kpi({ label, value, stat, icon }: { label: string; value: string; stat?: Comparison; icon: string }) {
  const change = stat ? percentChange(stat.current, stat.previous) : undefined;
  const tone = change === undefined || change === null || change === 0 ? "text-muted" : change > 0 ? "text-emerald-700" : "text-red-700";
  return (
    <div className={panel}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span className="rounded-lg bg-accent-soft p-2 text-accent">
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {change !== undefined && (
        <p className="mt-1 text-xs">
          {change === null ? (
            <span className="text-muted">{d.noPrevious}</span>
          ) : (
            <>
              <span className={`font-semibold ${tone}`}>
                {change > 0 ? "▲" : change < 0 ? "▼" : ""} {Math.abs(change)}%
              </span>{" "}
              <span className="text-muted">{d.vsPrevious}</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function QueueCard({ label, hint, count, href, icon, urgent }: { label: string; hint: string; count: number; href: string; icon: string; urgent: boolean }) {
  return (
    <Link href={href} className={`${panel} group flex items-center gap-4 transition hover:border-accent hover:shadow`}>
      <span className={`rounded-xl p-3 ${urgent ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"}`}>
        <Icon name={icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xl font-semibold leading-tight">{count}</span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span aria-hidden="true" className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-accent">→</span>
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const user = await requirePermission("admin.access", "/admin");
  const role = user.role;
  const a = t.admin;
  const canAnalytics = can(role, "analytics.view");
  const canBookings = can(role, "bookings.view");
  const canKyc = can(role, "kyc.review");
  const canUsers = can(role, "users.view");
  const dayAgo = new Date(Date.now() - 86_400_000);

  // Each figure is only fetched for people allowed to see it.
  const [pendingKyc, pendingListings, staleBookings, openRequests, analytics, growth, totals, byStatus, recent, latestKyc, latestUsers] = await Promise.all([
    canKyc ? prisma.kyc.count({ where: { status: "PENDING" } }) : null,
    can(role, "listings.review") ? prisma.listing.count({ where: { status: "PENDING" } }) : null,
    canBookings ? prisma.booking.count({ where: { status: "REQUESTED", createdAt: { lt: dayAgo } } }) : null,
    can(role, "requests.view") ? prisma.tripRequest.count({ where: { status: "OPEN" } }) : null,
    canAnalytics ? getAnalytics(30) : null,
    canAnalytics ? getGrowth(30) : null,
    canAnalytics
      ? Promise.all([
          prisma.user.count(),
          prisma.listing.count({ where: { status: "LIVE" } }),
          prisma.vendor.count({ where: { verificationStatus: "APPROVED" } }),
          prisma.booking.aggregate({ where: { status: "COMPLETED" }, _sum: { totalPrice: true } }),
        ])
      : null,
    canBookings ? prisma.booking.groupBy({ by: ["status"], _count: true }) : null,
    canBookings
      ? prisma.booking.findMany({
          orderBy: { createdAt: "desc" },
          take: 6,
          select: { id: true, createdAt: true, status: true, totalPrice: true, tourist: { select: { name: true } }, listing: { select: { title: true } } },
        })
      : null,
    canKyc
      ? prisma.kyc.findMany({
          orderBy: { submittedAt: "desc" },
          take: 5,
          select: { id: true, status: true, submittedAt: true, businessLegalName: true, user: { select: { name: true, role: true } } },
        })
      : null,
    canUsers ? prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, role: true, createdAt: true, emailVerifiedAt: true } }) : null,
  ]);

  const queues = [
    pendingKyc !== null && { key: "kyc", count: pendingKyc, href: "/admin/kyc", icon: "kyc" },
    pendingListings !== null && { key: "listings", count: pendingListings, href: "/admin/listings", icon: "listings" },
    staleBookings !== null && { key: "stale", count: staleBookings, href: "/admin/bookings", icon: "bookings" },
    openRequests !== null && { key: "openRequests", count: openRequests, href: "/admin/requests", icon: "requests" },
  ].filter(Boolean) as { key: keyof typeof d.queues; count: number; href: string; icon: string }[];

  const statusTotal = byStatus?.reduce((sum, row) => sum + row._count, 0) ?? 0;
  const countFor = (status: BookingStatus) => byStatus?.find((row) => row.status === status)?._count ?? 0;
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Karachi" }).format(new Date()));
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date());

  return (
    <AdminShell
      active="overview"
      title={d.greeting(user.name, hour)}
      description={`${today} · ${canAnalytics ? d.introAdmin : d.introModerator}`}
      actions={canAnalytics && <Link href="/admin/analytics" className={`${btnSecondary} py-2`}>{d.fullAnalytics}</Link>}
    >
      {queues.length > 0 && (
        <section aria-labelledby="queues">
          <h2 id="queues" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{d.queuesTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {queues.map((q) => (
              <QueueCard key={q.key} label={d.queues[q.key]} hint={d.queueHint[q.key]} count={q.count} href={q.href} icon={q.icon} urgent={q.count > 0} />
            ))}
          </div>
        </section>
      )}

      {analytics && growth && totals && (
        <>
          <section aria-labelledby="kpis" className="mt-8">
            <h2 id="kpis" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{d.kpiTitle}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label={d.kpi.requests} value={analytics.requests.current.toLocaleString("en-US")} stat={analytics.requests} icon="bookings" />
              <Kpi label={d.kpi.value} value={formatPrice(analytics.value.current)} stat={analytics.value} icon="analytics" />
              <Kpi label={d.kpi.users} value={growth.users.current.toLocaleString("en-US")} stat={growth.users} icon="users" />
              <Kpi label={d.kpi.vendors} value={growth.vendors.current.toLocaleString("en-US")} stat={growth.vendors} icon="vendors" />
            </div>
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <SeriesChart title={d.kpi.requests} period={analytics.period} series={analytics.requestSeries} />
            <SeriesChart title={d.kpi.users} period={growth.period} series={growth.userSeries} />
          </div>

          <section aria-labelledby="totals" className="mt-8">
            <h2 id="totals" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{d.totalsTitle}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Kpi label={d.kpi.totalUsers} value={totals[0].toLocaleString("en-US")} icon="users" />
              <Kpi label={d.kpi.liveListings} value={totals[1].toLocaleString("en-US")} icon="listings" />
              <Kpi label={d.kpi.approvedVendors} value={totals[2].toLocaleString("en-US")} icon="vendors" />
              <Kpi label={d.kpi.completedValue} value={formatPrice(totals[3]._sum.totalPrice ?? 0)} icon="analytics" />
            </div>
          </section>
        </>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        {byStatus && (
          <section className={panel}>
            <PanelHead title={d.bookingStatus} href="/admin/bookings" />
            <p className="text-3xl font-semibold">{statusTotal.toLocaleString("en-US")}</p>
            <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={STATUSES.map((s) => `${t.booking.status[s]} ${countFor(s)}`).join(", ")}>
              {statusTotal > 0 && STATUSES.map((s) => <div key={s} className={STATUS_COLORS[s].bar} style={{ width: `${(countFor(s) / statusTotal) * 100}%` }} />)}
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {STATUSES.map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${STATUS_COLORS[s].bar}`} />
                  <span className="flex-1">{t.booking.status[s]}</span>
                  <span className="font-semibold">{countFor(s)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {analytics && (
          <div className="xl:col-span-2">
            <BreakdownBars title={d.topCities} rows={analytics.byCity.slice(0, 6)} />
          </div>
        )}
        {latestKyc && (
          <section className={`${panel} ${analytics ? "xl:col-span-3" : "xl:col-span-2"}`}>
            <PanelHead title={d.latestKyc} href="/admin/kyc" />
            {latestKyc.length === 0 ? (
              <p className="text-sm text-muted">{d.nothing}</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {latestKyc.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                    <Link href={`/admin/kyc/${k.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-accent hover:underline">
                      {k.user.name}
                      {k.businessLegalName && <span className="font-normal text-muted"> · {k.businessLegalName}</span>}
                    </Link>
                    <span className="text-xs text-muted">{a.roles[k.user.role]}</span>
                    <span className="w-24 text-xs text-muted">{formatDate(k.submittedAt)}</span>
                    <Pill className={KYC_PILL[k.status]}>{a.kyc.statuses[k.status.toLowerCase() as keyof typeof a.kyc.statuses] ?? k.status}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {recent && (
          <section className={`${panel} ${latestUsers ? "xl:col-span-2" : "xl:col-span-3"}`}>
            <PanelHead title={d.recentBookings} href="/admin/bookings" />
            {recent.length === 0 ? (
              <p className="text-sm text-muted">{d.nothing}</p>
            ) : (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-y border-line bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                      <th className="px-5 py-2">{d.table.listing}</th>
                      <th className="px-3 py-2">{d.table.guest}</th>
                      <th className="px-3 py-2">{d.table.date}</th>
                      <th className="px-3 py-2 text-right">{d.table.amount}</th>
                      <th className="px-5 py-2">{d.table.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recent.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="max-w-64 truncate px-5 py-2.5 font-medium">
                          <Link href={`/admin/bookings/${b.id}`} className="hover:text-accent hover:underline">
                            {b.listing.title}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-muted">{b.tourist.name}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-muted">{formatDate(b.createdAt)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">{formatPrice(b.totalPrice)}</td>
                        <td className="px-5 py-2.5"><Pill className={STATUS_COLORS[b.status].pill}>{t.booking.status[b.status]}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
        {latestUsers && (
          <section className={panel}>
            <PanelHead title={d.latestUsers} href="/admin/users" />
            <ul className="divide-y divide-line text-sm">
              {latestUsers.map((u) => (
                <li key={u.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                    {u.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Link href={`/admin/users/${u.id}`} className="block truncate font-medium hover:text-accent hover:underline">
                      {u.name}
                    </Link>
                    <span className="block text-xs text-muted">{a.roles[u.role]} · {formatDate(u.createdAt)}</span>
                  </span>
                  {!u.emailVerifiedAt && <Pill className="bg-amber-50 text-amber-800 ring-amber-200">{a.users.emailPending}</Pill>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
