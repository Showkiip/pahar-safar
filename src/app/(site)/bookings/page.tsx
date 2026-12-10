import type { Metadata } from "next";
import Link from "next/link";
import { AccountNav } from "@/components/account-nav";
import { completeBooking, submitReview, touristCancelBooking } from "@/actions/booking";
import { ActionButton, ActionForm, SelectInput, SubmitButton, TextArea } from "@/components/form";
import { btnPrimary, cardClass, pageClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, toDateString, todayInPakistan } from "@/lib/format";
import { asBookedExtras } from "@/lib/listing-content";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.booking.myBookings, robots: { index: false } };

export default async function BookingsPage() {
  const user = await requireUser("/bookings");
  const bookings = await prisma.booking.findMany({
    where: { touristId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      package: { select: { name: true } },
      review: true,
      listing: { select: { title: true, slug: true, vendor: { select: { displayName: true, phone: true } } } },
    },
  });
  const b = t.booking;
  const today = todayInPakistan();

  return (
    <div className={`${pageClass} max-w-3xl py-6`}>
      <h1 className="mb-4 text-2xl font-bold">{b.myBookings}</h1>
      <AccountNav active="bookings" role={user.role} />
      {bookings.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-muted">{b.empty}</p>
          <Link href="/" className={`${btnPrimary} mt-4`}>{b.browse}</Link>
        </div>
      )}
      <ul className="mt-6 space-y-4">
        {bookings.map((booking) => {
          const ended = toDateString(booking.endDate) <= today;
          return (
            <li key={booking.id} className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <Link href={`/listing/${booking.listing.slug}`} className="font-semibold hover:underline">
                  {booking.listing.title}
                </Link>
                <span className="whitespace-nowrap rounded bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent-dark">
                  {b.status[booking.status]}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {booking.listing.vendor.displayName} · {booking.package?.name ?? b.customOffer}
              </p>
              <p className="mt-1 text-sm">
                {formatDate(booking.startDate)} to {formatDate(booking.endDate)} · {b.people_n(booking.people)}
              </p>
              <p className="mt-1 text-sm">
                {b.total}: <span className="font-semibold">{formatPrice(booking.totalPrice)}</span>
              </p>
              {asBookedExtras(booking.extras).length > 0 && (
              <p className="mt-1 text-sm text-muted">
                {b.extrasLabel}: {asBookedExtras(booking.extras).map((e) => `${e.label} (${formatPrice(e.amount)})`).join(", ")}
              </p>
            )}
              {booking.status === "CONFIRMED" && booking.listing.vendor.phone && (
                <p className="mt-1 text-sm">
                  {b.vendorPhone}: <a className="font-semibold text-accent" href={`tel:${booking.listing.vendor.phone}`}>{booking.listing.vendor.phone}</a>
                </p>
              )}
              {booking.status === "CANCELLED" && (
                <p className="mt-1 text-sm text-muted">
                  {booking.cancelledBy === "ADMIN" ? b.cancelledByAdmin : booking.cancelledBy === "VENDOR" ? b.cancelledByVendor : b.cancelledByTourist}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {(booking.status === "REQUESTED" || booking.status === "CONFIRMED") && (
                  <ActionButton action={touristCancelBooking.bind(null, booking.id)}>{b.cancel}</ActionButton>
                )}
                {booking.status === "CONFIRMED" && ended && (
                  <ActionButton action={completeBooking.bind(null, booking.id)} variant="primary">{b.markCompleted}</ActionButton>
                )}
              </div>

              {booking.status === "COMPLETED" && !booking.review && (
                <div className="mt-4 border-t border-line pt-4">
                  <h2 className="mb-3 text-sm font-semibold">{b.writeReview}</h2>
                  <ActionForm action={submitReview.bind(null, booking.id)} className="space-y-3">
                    <SelectInput
                      name="rating"
                      label={b.rating}
                      placeholder={t.wizard.select}
                      defaultValue=""
                      options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ★` }))}
                    />
                    <TextArea name="text" label={b.reviewText} maxLength={2000} />
                    <SubmitButton>{b.submitReview}</SubmitButton>
                  </ActionForm>
                </div>
              )}
              {booking.review && (
                <div className="mt-4 border-t border-line pt-4 text-sm">
                  <p className="font-semibold">{b.yourReview}: ★ {booking.review.rating}</p>
                  <p className="mt-1">{booking.review.text}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
