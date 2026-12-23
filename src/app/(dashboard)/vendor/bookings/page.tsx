import type { BookingStatus, Prisma } from "@prisma/client";
import type { Metadata } from "next";
import { Badge, bookingRef, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { BookingActions } from "@/components/vendor-booking-actions";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, toDateString, todayInPakistan } from "@/lib/format";
import { autoCompleteBookings } from "@/lib/booking-done-service";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.tabBookings, robots: { index: false } };

const PAGE_SIZE = 25;
const STATUSES: BookingStatus[] = ["REQUESTED", "CONFIRMED", "DISPUTED", "COMPLETED", "CANCELLED"];

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function VendorBookingsPage({ searchParams }: Props) {
  const vendor = await requireVendor("/vendor/bookings");
  await autoCompleteBookings();
  const v = t.vendor;
  const sp = await searchParams;
  const { q, page } = listParams(sp);

  const mine: Prisma.BookingWhereInput = { listing: { vendorId: vendor.id } };
  const search: Prisma.BookingWhereInput = q
    ? { ...mine, OR: [{ listing: { title: { contains: q } } }, { tourist: { name: { contains: q } } }, { id: { endsWith: q.toLowerCase() } }] }
    : mine;
  const counts = await prisma.booking.groupBy({ by: ["status"], where: search, _count: true });
  const countOf = (s: BookingStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  // New requests first when there are any, since they need an answer.
  const requested = sp.status === "all" ? "all" : STATUSES.find((s) => s === sp.status);
  const status = requested ?? (countOf("REQUESTED") > 0 ? "REQUESTED" : "all");
  const where: Prisma.BookingWhereInput = { ...search, ...(status !== "all" && { status }) };

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      orderBy: status === "CONFIRMED" ? { startDate: "asc" } : { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        tourist: { select: { name: true } },
        package: { select: { name: true } },
        listing: { select: { title: true } },
      },
    }),
    prisma.booking.count({ where }),
  ]);
  const today = todayInPakistan();

  const tabs = [
    ...STATUSES.map((s) => ({ value: s, label: v.bookingTabs[s], count: countOf(s) })),
    { value: "all", label: v.bookingTabs.all, count: counts.reduce((sum, c) => sum + c._count, 0) },
  ];

  return (
    <PageBody>
      <PageHeader title={v.tabBookings} description={v.bookingsIntro} />
      <DataTable
        empty={bookings.length === 0}
        minWidth="md:min-w-[860px]"
        toolbar={<TableToolbar base="/vendor/bookings" current={status} q={q} tabs={tabs} placeholder={v.searchBookings} />}
        head={
          <>
            <Th>{v.colGuest}</Th>
            <Th className="hidden md:table-cell">{v.colTrip}</Th>
            <Th className="hidden md:table-cell">{v.colDates}</Th>
            <Th align="right" className="hidden md:table-cell">{v.colTotal}</Th>
            <Th className="hidden md:table-cell">{v.colStatus}</Th>
            <Th align="right">{v.colActions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/vendor/bookings?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {bookings.map((booking) => (
          <Tr key={booking.id}>
            <Td>
              <Person name={booking.tourist.name} href={`/vendor/bookings/${booking.id}`} sub={`#${bookingRef(booking.id)} · ${t.booking.people_n(booking.people)}`} />
              {/* On phones the other columns are hidden, so the essentials go here. */}
              <div className="mt-2 space-y-1 pl-12 text-xs text-slate-500 md:hidden">
                <p className="line-clamp-1 text-slate-700">{booking.listing.title}</p>
                <p>{formatDate(booking.startDate)} → {formatDate(booking.endDate)} · <span className="font-semibold text-slate-900">{formatPrice(booking.totalPrice)}</span></p>
                <Badge tone={TONE.booking[booking.status]}>{t.booking.status[booking.status]}</Badge>
              </div>
            </Td>
            <Td className="hidden max-w-[260px] md:table-cell">
              <p className="truncate font-medium text-slate-900">{booking.listing.title}</p>
              <p className="truncate text-xs text-slate-500">{booking.package?.name ?? t.booking.customOffer}</p>
            </Td>
            <Td className="hidden whitespace-nowrap md:table-cell">
              {formatDate(booking.startDate)}
              <p className="text-xs text-slate-500">→ {formatDate(booking.endDate)}</p>
            </Td>
            <Td align="right" className="hidden whitespace-nowrap font-semibold text-slate-900 md:table-cell">{formatPrice(booking.totalPrice)}</Td>
            <Td className="hidden md:table-cell"><Badge tone={TONE.booking[booking.status]}>{t.booking.status[booking.status]}</Badge></Td>
            <Td>
              <RowActions>
                <IconLink href={`/vendor/bookings/${booking.id}`} icon="view" label={v.viewBooking} />
                <BookingActions id={booking.id} status={booking.status} ended={toDateString(booking.endDate) <= today} doneAt={booking.vendorDoneAt} variant="icon" standing={vendor.cancelStanding} />
              </RowActions>
            </Td>
          </Tr>
        ))}
      </DataTable>
    </PageBody>
  );
}
