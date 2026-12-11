import type { Metadata } from "next";
import { ListingLink } from "@/components/listing-link";
import Link from "next/link";
import { Icon } from "@/components/admin-icons";
import { Badge, Panel, TONE } from "@/components/admin-ui";
import { EmptyState, PageBody, PageHeader, StatCard } from "@/components/dashboard-ui";
import { Photo } from "@/components/photo";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { kycState } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, todayInPakistan } from "@/lib/format";
import { notificationText } from "@/lib/notifications";
import { isStaff } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.account.title, robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser("/account");
  const a = t.account;
  const staff = isStaff(user.role);
  const today = new Date(`${todayInPakistan()}T00:00:00Z`);
  const now = new Date();

  const [upcoming, confirmedCount, pendingCount, openRequests, unread, recent] = await Promise.all([
    prisma.booking.findMany({
      where: { touristId: user.id, status: { in: ["REQUESTED", "CONFIRMED"] }, endDate: { gte: today } },
      orderBy: { startDate: "asc" },
      take: 3,
      include: { listing: { select: { title: true, slug: true, status: true, photos: true, location: { select: { name: true } } } } },
    }),
    prisma.booking.count({ where: { touristId: user.id, status: "CONFIRMED", endDate: { gte: today } } }),
    prisma.booking.count({ where: { touristId: user.id, status: "REQUESTED" } }),
    prisma.tripRequest.count({ where: { touristId: user.id, status: "OPEN", expiresAt: { gt: now } } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 4 }),
  ]);

  const kyc = kycState(user.kyc);
  const steps = staff
    ? []
    : [
        { label: a.steps.email, done: Boolean(user.emailVerifiedAt), href: "/verify-email" },
        { label: kyc === "PENDING" ? a.steps.kycPending : a.steps.kyc, done: kyc === "APPROVED" || kyc === "PENDING", href: "/verification" },
        { label: a.steps.phone, done: Boolean(user.phone), href: "/account/settings" },
      ];
  const done = steps.filter((s) => s.done).length;

  return (
    <PageBody>
      <PageHeader
        title={a.greeting(user.name)}
        description={a.intro}
        actions={
          !staff && (
            <>
              <Link href="/search" className={btnSecondary}>
                <Icon name="search" className="h-4 w-4" />
                {a.findStay}
              </Link>
              <Link href="/requests/new" className={btnPrimary}>
                <Icon name="plus" className="h-4 w-4" />
                {a.postRequest}
              </Link>
            </>
          )
        }
      />

      {steps.length > 0 && done < steps.length && (
        <Panel title={a.setupTitle} actions={<span className="text-sm font-semibold text-slate-500">{done} / {steps.length}</span>} className="mb-6">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {steps.map((step) => (
              <li key={step.label}>
                {step.done ? (
                  <span className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                    <Icon name="check" className="h-4 w-4" /> {step.label}
                  </span>
                ) : (
                  <Link href={step.href} className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900 hover:bg-amber-100">
                    <Icon name="arrow" className="h-4 w-4" /> {step.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {!staff && (
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label={a.stats.upcoming} value={confirmedCount} icon="bookings" href="/bookings" />
          <StatCard label={a.stats.pending} value={pendingCount} icon="requests" href="/bookings" />
          <StatCard label={a.stats.openRequests} value={openRequests} icon="search" href="/requests" />
          <StatCard label={a.stats.unread} value={unread} icon="bell" href="/notifications" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {!staff && (
          <Panel title={a.upcomingTitle} actions={<Link href="/bookings" className="text-sm font-semibold text-accent hover:underline">{a.viewAll}</Link>} flush>
            {upcoming.length === 0 ? (
              <EmptyState icon="bookings" title={a.noUpcoming} action={<Link href="/search" className={btnSecondary}>{a.findStay}</Link>} />
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex gap-4 px-5 py-4">
                    <div className="relative h-16 w-24 flex-none overflow-hidden rounded-lg bg-slate-100">
                      <Photo src={b.listing.photos[0]} alt={b.listing.title} sizes="96px" />
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <ListingLink listing={b.listing} className="line-clamp-1 font-medium text-ink hover:underline">{b.listing.title}</ListingLink>
                        <Badge tone={TONE.booking[b.status]}>{t.booking.status[b.status]}</Badge>
                      </div>
                      <p className="mt-0.5 text-slate-500">
                        {b.listing.location.name} · {formatDate(b.startDate)} – {formatDate(b.endDate)}
                      </p>
                      <p className="mt-0.5 font-semibold">{formatPrice(b.totalPrice)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        <Panel title={a.recentTitle} actions={<Link href="/notifications" className="text-sm font-semibold text-accent hover:underline">{a.viewAll}</Link>} flush>
          {recent.length === 0 ? (
            <EmptyState icon="bell" title={a.noRecent} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((n) => (
                <li key={n.id}>
                  <Link href={n.link} className="flex gap-3 px-5 py-3 text-sm hover:bg-slate-50">
                    <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${n.readAt ? "bg-slate-200" : "bg-accent"}`} aria-hidden="true" />
                    <span className="min-w-0">
                      <span className={n.readAt ? "text-slate-600" : "font-medium text-ink"}>{notificationText(n.type, n.params)}</span>
                      <span className="mt-0.5 block text-xs text-slate-400">{formatDate(n.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </PageBody>
  );
}
