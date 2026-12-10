import type { BookingStatus } from "@prisma/client";
import type { Metadata } from "next";
import { acceptBooking, completeBooking, declineBooking, vendorCancelBooking } from "@/actions/booking";
import { ActionButton } from "@/components/form";
import { VendorTabs } from "@/components/vendor-tabs";
import { cardClass, pageClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, toDateString, todayInPakistan } from "@/lib/format";
import { asAnswers, asBookedExtras } from "@/lib/listing-content";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.tabBookings, robots: { index: false } };

const ORDER: Record<BookingStatus, number> = { REQUESTED: 0, CONFIRMED: 1, COMPLETED: 2, CANCELLED: 3 };

export default async function VendorBookingsPage() {
  const vendor = await requireVendor("/vendor/bookings");
  const bookings = await prisma.booking.findMany({
    where: { listing: { vendorId: vendor.id } },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      tourist: { select: { name: true } },
      package: { select: { name: true } },
      listing: { select: { title: true } },
    },
  });
  bookings.sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const v = t.vendor;
  const b = t.booking;
  const today = todayInPakistan();

  return (
    <div className={`${pageClass} max-w-4xl py-6`}>
      <h1 className="mb-4 text-2xl font-bold">{v.tabBookings}</h1>
      <VendorTabs active="bookings" />
      {bookings.length === 0 && <p className="py-16 text-center text-muted">{v.noBookings}</p>}
      <ul className="mt-4 space-y-3">
        {bookings.map((booking) => (
          <li key={booking.id} className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">{booking.listing.title}</p>
              <span className="whitespace-nowrap rounded bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-dark">
                {b.status[booking.status]}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">{v.from}: {booking.tourist.name} · {booking.package?.name ?? b.customOffer}</p>
            <p className="mt-1 text-sm">
              {formatDate(booking.startDate)} to {formatDate(booking.endDate)} · {b.people_n(booking.people)}
            </p>
            <p className="mt-1 text-sm">{b.total}: <span className="font-semibold">{formatPrice(booking.totalPrice)}</span></p>
            {asBookedExtras(booking.extras).length > 0 && (
              <p className="mt-1 text-sm text-muted">
                {b.extrasLabel}: {asBookedExtras(booking.extras).map((e) => `${e.label} (${formatPrice(e.amount)})`).join(", ")}
              </p>
            )}
            {(booking.status === "REQUESTED" || booking.status === "CONFIRMED") && (
              <p className="mt-1 text-sm">
                {v.contact}: <a className="font-semibold text-accent" href={`tel:${booking.contactPhone}`}>{booking.contactPhone}</a>
              </p>
            )}
            {asAnswers(booking.answers).map((a) => (
              <p key={a.question} className="mt-2 text-sm">
                <span className="text-muted">{a.question}</span> {a.answer}
              </p>
            ))}
            {booking.message && <p className="mt-2 rounded bg-gray-50 p-2 text-sm">{booking.message}</p>}
            {booking.status === "CANCELLED" && (
              <p className="mt-1 text-sm text-muted">
                {booking.cancelledBy === "ADMIN" ? b.cancelledByAdmin : booking.cancelledBy === "VENDOR" ? b.cancelledByVendor : b.cancelledByGuest}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {booking.status === "REQUESTED" && (
                <>
                  <ActionButton action={acceptBooking.bind(null, booking.id)} variant="primary">{v.accept}</ActionButton>
                  <ActionButton action={declineBooking.bind(null, booking.id)}>{v.decline}</ActionButton>
                </>
              )}
              {booking.status === "CONFIRMED" && (
                <>
                  {toDateString(booking.endDate) <= today && (
                    <ActionButton action={completeBooking.bind(null, booking.id)} variant="primary">{v.markCompleted}</ActionButton>
                  )}
                  <ActionButton action={vendorCancelBooking.bind(null, booking.id)}>{v.cancelConfirmed}</ActionButton>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
