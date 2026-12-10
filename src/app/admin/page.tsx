import type { BookingStatus } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell, Tile } from "@/components/admin-shell";
import { btnSecondary, cardClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.title, robots: { index: false } };

const STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED"];

export default async function AdminOverviewPage() {
  await requirePermission("admin.access", "/admin");
  const a = t.admin;
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [users, vendors, live, bookings, month, value, pendingKyc, pendingListings, byStatus, recent] = await Promise.all([
    prisma.user.count(),
    prisma.vendor.count({ where: { verificationStatus: "APPROVED" } }),
    prisma.listing.count({ where: { status: "LIVE" } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.booking.aggregate({ where: { status: "COMPLETED" }, _sum: { totalPrice: true } }),
    // Vendors are approved through their identity check, so this covers them too.
    prisma.kyc.count({ where: { status: "PENDING" } }),
    prisma.listing.count({ where: { status: "PENDING" } }),
    prisma.booking.groupBy({ by: ["status"], _count: true }),
    prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { tourist: { select: { name: true } }, listing: { select: { title: true } } },
    }),
  ]);
  const countFor = (status: BookingStatus) => byStatus.find((row) => row.status === status)?._count ?? 0;

  return (
    <AdminShell active="overview">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Tile label={a.stats.users} value={users} />
        <Tile label={a.stats.vendors} value={vendors} />
        <Tile label={a.stats.live} value={live} />
        <Tile label={a.stats.bookings} value={bookings} />
        <Tile label={a.stats.thisMonth} value={month} />
        <Tile label={a.stats.completedValue} value={formatPrice(value._sum.totalPrice ?? 0)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={cardClass}>
          <h2 className="font-semibold">{a.needsAttention}</h2>
          {pendingKyc + pendingListings === 0 && <p className="mt-3 text-sm text-muted">{a.allClear}</p>}
          <ul className="mt-3 space-y-3 text-sm">
            {pendingKyc > 0 && (
              <li className="flex items-center justify-between gap-3">
                {a.pendingKycCount(pendingKyc)}
                <Link href="/admin/kyc" className={`${btnSecondary} px-3 py-1.5`}>{a.review}</Link>
              </li>
            )}
            {pendingListings > 0 && (
              <li className="flex items-center justify-between gap-3">
                {a.pendingListingsCount(pendingListings)}
                <Link href="/admin/listings" className={`${btnSecondary} px-3 py-1.5`}>{a.review}</Link>
              </li>
            )}
          </ul>
        </section>

        <section className={cardClass}>
          <h2 className="font-semibold">{a.bookingStatus}</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            {STATUSES.map((status) => (
              <div key={status}>
                <dt className="text-muted">{t.booking.status[status]}</dt>
                <dd className="text-lg font-semibold">{countFor(status)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className={`${cardClass} mt-6`}>
        <h2 className="font-semibold">{a.recentBookings}</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {recent.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="min-w-0 flex-1 basis-56 truncate">{b.listing.title}</span>
              <span className="text-muted">{b.tourist.name}</span>
              <span className="text-muted">{formatDate(b.createdAt)}</span>
              <span className="font-semibold">{t.booking.status[b.status]}</span>
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
