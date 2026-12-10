import type { Metadata } from "next";
import Link from "next/link";
import { KycNotice } from "@/components/kyc-notice";
import { VendorTabs } from "@/components/vendor-tabs";
import { providerLabel } from "@/lib/accounts";
import { btnDark, btnSecondary, pageClass } from "@/components/ui";
import { LevelBadge } from "@/components/listing-card";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { requireUser, requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.dashboard, robots: { index: false } };

const cardClass = "rounded-xl border border-line bg-white p-6";

function responseText(mins: number | null) {
  if (mins === null) return t.vendor.noData;
  if (mins < 60) return t.duration.minutes(Math.max(1, mins));
  if (mins < 1440) return t.duration.hours(Math.round(mins / 60));
  return t.duration.days(Math.round(mins / 1440));
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

export default async function VendorHomePage() {
  const user = await requireUser("/vendor");
  const vendor = await requireVendor();
  const v = t.vendor;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const scope = { listing: { vendorId: vendor.id } };

  const [requests, active, activeSum, earned, liveCount, kyc, reviews] = await Promise.all([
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
  const missing = items.filter((i) => !i.done);
  const month = now.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });

  return (
    <div className="-mb-16 bg-white pb-12">
      <div className={`${pageClass} py-6`}>
        <VendorTabs active="home" />
        {vendor.verificationStatus !== "APPROVED" && (
          <div className="mt-6">
            <KycNotice user={{ email: user.email, emailVerifiedAt: user.emailVerifiedAt, kyc }} vendor />
          </div>
        )}

        <div className={`${cardClass} mt-6 flex flex-wrap items-center gap-4`}>
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-xl font-semibold text-accent-dark">
            {vendor.displayName[0]}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">{vendor.displayName}</h1>
            <p className="text-sm text-muted">
              {providerLabel(vendor.kind, vendor.providerType)} · {v.verification[vendor.verificationStatus]}
            </p>
            {vendor.verificationNote && <p className="text-sm text-danger">{vendor.verificationNote}</p>}
          </div>
          <LevelBadge level={vendor.level} />
          <Link href="/vendor/listings/new" className={`${btnDark} py-2`}>{v.createListing}</Link>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <section className={cardClass}>
              <h2 className="text-xl font-semibold">{v.bookingsCard}</h2>
              {active.length === 0 ? (
                <p className="mt-4 rounded-lg border border-line bg-gray-50 p-4 text-sm font-medium">{v.noActiveBookings}</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {active.map((b) => (
                    <li key={b.id} className="py-3 text-sm">
                      <p className="font-medium">{b.listing.title}</p>
                      <p className="text-muted">{formatDate(b.startDate)} · {formatPrice(b.totalPrice)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="text-xl font-semibold">{v.respondTitle}</h2>
              {requests.length === 0 ? (
                <p className="mt-4 text-sm text-muted">{v.noRequests}</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {requests.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium">{b.tourist.name}</p>
                        <p className="truncate text-muted">{b.listing.title}</p>
                      </div>
                      <Link href="/vendor/bookings" className={`${btnSecondary} px-3 py-1.5`}>{v.respond}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section className={cardClass}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-xl font-semibold">{v.strengthTitle}</h2>
                <p><span className="text-2xl font-semibold">{score}</span><span className="text-muted"> / {items.length}</span></p>
              </div>
              <p className="mt-3 text-sm text-muted">{v.strengthIntro}</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full bg-ink" style={{ width: `${(score / items.length) * 100}%` }} />
              </div>
              {missing.length > 0 && (
                <ul className="mt-4 list-disc space-y-1 pl-4 text-sm">
                  {missing.map((i) => (
                    <li key={i.label}>{i.label}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className={cardClass}>
              <h2 className="text-xl font-semibold">{v.performanceTitle}</h2>
              <div className="mt-4 space-y-3">
                <Stat label={v.earnedIn(month)} value={formatPrice(earned._sum.totalPrice ?? 0)} />
                <div className="grid grid-cols-2 gap-3">
                  <Stat label={v.activeTotal} value={formatPrice(activeSum._sum.totalPrice ?? 0)} />
                  <Stat label={v.rating} value={reviews._count ? `${(reviews._avg.rating ?? 0).toFixed(1)} ★` : v.noData} />
                  <Stat label={v.responseTime} value={responseText(vendor.avgResponseMins)} />
                  <Stat label={v.cancellationRate} value={`${Math.round(vendor.cancellationRate * 100)} %`} />
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
