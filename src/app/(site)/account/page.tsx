import type { Metadata } from "next";
import Link from "next/link";
import { AccountNav } from "@/components/account-nav";
import { Photo } from "@/components/photo";
import { btnPrimary, btnSecondary, pageClass } from "@/components/ui";
import { kycState } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, todayInPakistan } from "@/lib/format";
import { notificationText } from "@/lib/notifications";
import { isStaff } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.account.title, robots: { index: false } };

const card = "rounded-xl border border-line bg-white p-5";

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className={`${card} block transition hover:border-ink`}>
      <p className="text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-sm text-muted">{label}</p>
    </Link>
  );
}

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
      include: { listing: { select: { title: true, slug: true, photos: true, location: { select: { name: true } } } } },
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
    <div className="-mb-16 min-h-[70vh] bg-gray-50 pb-12">
      <div className={`${pageClass} max-w-5xl py-6`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{a.greeting(user.name)}</h1>
            <p className="mt-1 text-sm text-muted">{a.intro}</p>
          </div>
          {!staff && (
            <div className="flex flex-wrap gap-2">
              <Link href="/search" className={btnSecondary}>{a.findStay}</Link>
              <Link href="/requests/new" className={btnPrimary}>{a.postRequest}</Link>
            </div>
          )}
        </div>
        <AccountNav active="overview" role={user.role} />

        {steps.length > 0 && (
          <section className={`${card} mt-6`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-semibold">{a.setupTitle}</h2>
              <span className="text-sm text-muted">{done} / {steps.length}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
            </div>
            {done === steps.length ? (
              <p className="mt-3 text-sm text-green-800">{a.setupDone}</p>
            ) : (
              <ul className="mt-4 grid gap-2 sm:grid-cols-3">
                {steps.map((step) => (
                  <li key={step.label}>
                    {step.done ? (
                      <span className="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">
                        <span aria-hidden="true">✓</span> {step.label}
                      </span>
                    ) : (
                      <Link href={step.href} className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100">
                        <span aria-hidden="true">→</span> {step.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {!staff && (
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label={a.stats.upcoming} value={confirmedCount} href="/bookings" />
            <Stat label={a.stats.pending} value={pendingCount} href="/bookings" />
            <Stat label={a.stats.openRequests} value={openRequests} href="/requests" />
            <Stat label={a.stats.unread} value={unread} href="/notifications" />
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {!staff && (
            <section className={card}>
              <div className="flex items-baseline justify-between">
                <h2 className="font-semibold">{a.upcomingTitle}</h2>
                <Link href="/bookings" className="text-sm font-semibold text-accent hover:underline">{a.viewAll}</Link>
              </div>
              {upcoming.length === 0 ? (
                <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-muted">{a.noUpcoming}</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {upcoming.map((b) => (
                    <li key={b.id} className="flex gap-3">
                      <div className="relative h-16 w-20 flex-none overflow-hidden rounded-md bg-gray-100">
                        <Photo src={b.listing.photos[0]} alt={b.listing.title} sizes="80px" />
                      </div>
                      <div className="min-w-0 text-sm">
                        <Link href={`/listing/${b.listing.slug}`} className="line-clamp-1 font-medium hover:underline">{b.listing.title}</Link>
                        <p className="text-muted">
                          {b.listing.location.name} · {formatDate(b.startDate)} – {formatDate(b.endDate)}
                        </p>
                        <p>
                          {formatPrice(b.totalPrice)} · <span className="font-semibold">{t.booking.status[b.status]}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className={card}>
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold">{a.recentTitle}</h2>
              <Link href="/notifications" className="text-sm font-semibold text-accent hover:underline">{a.viewAll}</Link>
            </div>
            {recent.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{a.noRecent}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {recent.map((n) => (
                  <li key={n.id} className="py-2.5 text-sm">
                    <Link href={n.link} className={`hover:underline ${n.readAt ? "text-muted" : "font-medium"}`}>
                      {notificationText(n.type, n.params)}
                    </Link>
                    <p className="text-xs text-muted">{formatDate(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
