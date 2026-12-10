import type { BookingStatus } from "@prisma/client";
import type { Metadata } from "next";
import { AdminShell, FilterChips } from "@/components/admin-shell";
import { Pagination } from "@/components/pagination";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.bookings, robots: { index: false } };

const PAGE_SIZE = 30;
const STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED"];
const headClass = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

export default async function AdminBookingsPage({ searchParams }: Props) {
  await requirePermission("bookings.view", "/admin/bookings");
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status) ?? "REQUESTED";
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);
  const where = { status };
  const [bookings, total, counts] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { tourist: { select: { name: true } }, listing: { select: { title: true, vendor: { select: { displayName: true } } } } },
    }),
    prisma.booking.count({ where }),
    prisma.booking.groupBy({ by: ["status"], _count: true }),
  ]);

  return (
    <AdminShell active="bookings">
      <FilterChips
        base="/admin/bookings"
        current={status}
        options={STATUSES.map((s) => ({ value: s, label: t.booking.status[s], count: counts.find((c) => c.status === s)?._count ?? 0 }))}
      />
      <div className="overflow-hidden border border-gray-300 bg-white">
        {bookings.length === 0 ? (
          <p className="py-12 text-center text-muted">{t.admin.empty}</p>
        ) : (
          <table className="w-full table-fixed text-sm">
            <thead className="border-b border-line">
              <tr>
                <th className={headClass}>{t.vendor.colListing}</th>
                <th className={`${headClass} hidden md:table-cell`}>{t.admin.vendorLabel}</th>
                <th className={`${headClass} hidden sm:table-cell`}>{t.admin.tourist}</th>
                <th className={`${headClass} hidden w-44 lg:table-cell`}>{t.booking.startDate}</th>
                <th className={`${headClass} w-28`}>{t.booking.total}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td className="truncate px-4 py-3">{b.listing.title}</td>
                  <td className="hidden truncate px-4 py-3 md:table-cell">{b.listing.vendor.displayName}</td>
                  <td className="hidden truncate px-4 py-3 sm:table-cell">{b.tourist.name}</td>
                  <td className="hidden px-4 py-3 lg:table-cell">{formatDate(b.startDate)}</td>
                  <td className="px-4 py-3 font-semibold">{formatPrice(b.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/bookings?${new URLSearchParams({ status, page: String(p) })}`}
      />
    </AdminShell>
  );
}
