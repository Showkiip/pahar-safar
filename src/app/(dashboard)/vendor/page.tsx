import type { Metadata } from "next";
import Link from "next/link";
import { KycNotice } from "@/components/kyc-notice";
import { Icon } from "@/components/admin-icons";
import { Badge, Callout, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { EmptyState, PageBody, PageHeader, StatCard } from "@/components/dashboard-ui";
import { providerLabel } from "@/lib/accounts";
import { btnPrimary, btnSecondary, btnSmall } from "@/components/ui";
import { LevelBadge } from "@/components/listing-card";
import { LimitsPanel, StandingPanel } from "@/components/vendor-limits";
import { listingsInUse } from "@/lib/vendor-status";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { requireUser, requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.dashboard, robots: { index: false } };

function responseText(mins: number | null) {
  if (mins === null) return t.vendor.noData;
  if (mins < 60) return t.duration.minutes(Math.max(1, mins));
  if (mins < 1440) return t.duration.hours(Math.round(mins / 60));
  return t.duration.days(Math.round(mins / 1440));
}

export default async function VendorHomePage() {
  const user = await requireUser("/vendor");
  const vendor = await requireVendor();
  const v = t.vendor;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const scope = { listing: { vendorId: vendor.id } };

  const [requests, active, activeSum, earned, liveCount, kyc, reviews, inUse] = await Promise.all([
    prisma.booking.findMany({
      where: { ...scope, status: "REQUESTED" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { tourist: { select: { name: true } }, listing: { select: { title: true } } },
    }),
    prisma.booking.findMany({
      where: { ...scope, status: "CONFIRMED" },
      orderBy: { startDate: "asc" },
      take: 5,
      include: { listing: { select: { title: true } } },
    }),
    prisma.booking.aggregate({ where: { ...scope, status: "CONFIRMED" }, _sum: { totalPrice: true } }),
    prisma.booking.aggregate({ where: { ...scope, status: "COMPLETED", endDate: { gte: monthStart } }, _sum: { totalPrice: true } }),
    prisma.listing.count({ where: { vendorId: vendor.id, status: "LIVE" } }),
    prisma.kyc.findUnique({ where: { userId: vendor.userId }, select: { status: true, note: true } }),
    prisma.review.aggregate({ where: { ...scope, hidden: false }, _avg: { rating: true }, _count: true }),
    listingsInUse(vendor.id),
  ]);

  const items = [
    { label: v.strengthItems.phone, done: Boolean(vendor.phone) },
    { label: v.strengthItems.payout, done: Boolean(vendor.payoutAccount) },
    { label: v.strengthItems.kyc, done: Boolean(kyc) && kyc?.status !== "REJECTED" },
    { label: v.strengthItems.verified, done: vendor.verificationStatus === "APPROVED" },
    { label: v.strengthItems.live, done: liveCount > 0 },
    { label: v.strengthItems.review, done: reviews._count > 0 },
  ];
  const score = items.filter((i) => i.done).length;
  const month = now.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });

  return (
    <PageBody>
      <PageHeader
        title={vendor.displayName}
        badge={<><Badge tone={TONE.verification[vendor.verificationStatus]}>{v.verification[vendor.verificationStatus]}</Badge><LevelBadge level={vendor.level} /></>}
        description={providerLabel(vendor.kind, vendor.providerType)}
        actions={
          <>
            <Link href="/vendor/listings" className={btnSecondary}>{v.navListings}</Link>
            <Link href="/vendor/listings/new" className={btnPrimary}>
              <Icon name="plus" className="h-4 w-4" />
              {v.createListing}
            </Link>
          </>
        }
      />
      {vendor.verificationNote && <div className="mb-6"><Callout tone="red">{vendor.verificationNote}</Callout></div>}
      {vendor.verificationStatus !== "APPROVED" && (
        <div className="mb-6">
          <KycNotice user={{ email: user.email, emailVerifiedAt: user.emailVerifiedAt, kyc }} vendor />
        </div>
      )}

      {vendor.cancelStanding !== "GOOD" && (
        <div className="mb-6">
          <StandingPanel standing={vendor.cancelStanding} recent={vendor.recentCancellations} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={v.earnedIn(month)} value={formatPrice(earned._sum.totalPrice ?? 0)} icon="analytics" />
        <StatCard label={v.activeTotal} value={formatPrice(activeSum._sum.totalPrice ?? 0)} icon="bookings" href="/vendor/bookings?status=CONFIRMED" />
        <StatCard label={v.rating} value={reviews._count ? `${(reviews._avg.rating ?? 0).toFixed(1)} ★` : v.noData} icon="reviews" hint={reviews._count ? v.reviewsN(reviews._count) : undefined} />
        <StatCard label={v.responseTime} value={responseText(vendor.avgResponseMins)} icon="requests" hint={`${v.cancellationRate}: ${Math.round(vendor.cancellationRate * 100)} %`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Panel
            title={v.respondTitle}
            actions={<Link href="/vendor/bookings?status=REQUESTED" className="text-sm font-semibold text-accent hover:underline">{t.account.viewAll}</Link>}
            flush
          >
            {requests.length === 0 ? (
              <EmptyState icon="check" title={v.noRequests} />
            ) : (
              <ul className="divide-y divide-slate-100">
                {requests.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <Person name={b.tourist.name} sub={<span className="line-clamp-1">{b.listing.title} · {formatDate(b.startDate)}</span>} />
                    <Link href={`/vendor/bookings/${b.id}`} className={`${btnPrimary} ${btnSmall}`}>{v.respond}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title={v.bookingsCard}
            actions={<Link href="/vendor/bookings?status=CONFIRMED" className="text-sm font-semibold text-accent hover:underline">{t.account.viewAll}</Link>}
            flush
          >
            {active.length === 0 ? (
              <EmptyState icon="bookings" title={v.noActiveBookings} />
            ) : (
              <ul className="divide-y divide-slate-100">
                {active.map((b) => (
                  <li key={b.id}>
                    <Link href={`/vendor/bookings/${b.id}`} className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{b.listing.title}</p>
                        <p className="text-xs text-slate-500">{formatDate(b.startDate)}</p>
                      </div>
                      <span className="whitespace-nowrap text-sm font-semibold">{formatPrice(b.totalPrice)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <LimitsPanel level={vendor.level} used={inUse} />
          {vendor.cancelStanding === "GOOD" && <StandingPanel standing="GOOD" recent={0} />}
          <Panel title={v.strengthTitle} actions={<span className="text-sm font-semibold">{score} / {items.length}</span>}>
            <p className="text-sm text-slate-500">{v.strengthIntro}</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(score / items.length) * 100}%` }} />
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {items.map((i) => (
                <li key={i.label} className="flex items-center gap-2.5">
                  <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full ${i.done ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}>
                    <Icon name={i.done ? "check" : "plus"} className="h-3 w-3" />
                  </span>
                  <span className={i.done ? "text-slate-500 line-through decoration-slate-300" : "font-medium text-ink"}>{i.label}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={v.performanceTitle}>
            <DefList
              items={[
                [v.liveListings, String(liveCount)],
                [v.cancellationRate, `${Math.round(vendor.cancellationRate * 100)} %`],
                [v.responseTime, responseText(vendor.avgResponseMins)],
              ]}
            />
            <Link href="/vendor/analytics" className={`${btnSecondary} mt-4 w-full`}>{v.navAnalytics}</Link>
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
