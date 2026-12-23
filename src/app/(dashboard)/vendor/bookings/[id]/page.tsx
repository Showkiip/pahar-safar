import type { Metadata } from "next";
import { ListingLink } from "@/components/listing-link";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/admin-icons";
import { Badge, bookingRef, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { MessageButton } from "@/components/message-button";
import { btnSecondary } from "@/components/ui";
import { BookingActions } from "@/components/vendor-booking-actions";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, toDateString, todayInPakistan } from "@/lib/format";
import { asAnswers, asBookedExtras } from "@/lib/listing-content";
import { autoCompleteBookings } from "@/lib/booking-done-service";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.viewBooking, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function VendorBookingPage({ params }: Props) {
  const { id } = await params;
  const vendor = await requireVendor(`/vendor/bookings/${id}`);
  await autoCompleteBookings();
  // Scoped to this vendor's listings, so another vendor's booking is simply not found.
  const booking = await prisma.booking.findFirst({
    where: { id, listing: { vendorId: vendor.id } },
    include: {
      tourist: { select: { name: true } },
      package: { select: { name: true } },
      listing: { select: { title: true, slug: true, status: true } },
    },
  });
  if (!booking) notFound();

  const v = t.vendor;
  const b = t.booking;
  const extras = asBookedExtras(booking.extras);
  const answers = asAnswers(booking.answers);
  const extrasTotal = extras.reduce((sum, e) => sum + e.amount, 0);
  const open = booking.status === "REQUESTED" || booking.status === "CONFIRMED";
  const ended = toDateString(booking.endDate) <= todayInPakistan();

  return (
    <PageBody width="max-w-5xl">
      <PageHeader
        back={{ href: "/vendor/bookings", label: v.backToBookings }}
        title={v.bookingTitle(`#${bookingRef(booking.id)}`)}
        badge={<Badge tone={TONE.booking[booking.status]}>{b.status[booking.status]}</Badge>}
        description={`${v.requestedOn} ${formatDate(booking.createdAt)}`}
        actions={<><MessageButton kind="BOOKING" refId={booking.id} small={false} /><BookingActions id={booking.id} status={booking.status} ended={ended} doneAt={booking.vendorDoneAt} variant="button" standing={vendor.cancelStanding} /></>}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel title={v.tripTitle}>
            <DefList
              items={[
                [v.colTrip, <ListingLink key="l" listing={booking.listing} className="text-accent hover:underline">{booking.listing.title}</ListingLink>],
                [v.package, booking.package?.name ?? b.customOffer],
                [v.colDates, `${formatDate(booking.startDate)} – ${formatDate(booking.endDate)}`],
                [b.people, b.people_n(booking.people)],
                ...(booking.status === "CANCELLED"
                  ? ([[b.status.CANCELLED, booking.cancelledBy === "ADMIN" ? b.cancelledByAdmin : booking.cancelledBy === "VENDOR" ? b.cancelledByVendor : b.cancelledByGuest]] as [string, string][])
                  : []),
                ...(booking.cancelReason ? ([[v.reason, booking.cancelReason]] as [string, string][]) : []),
              ]}
            />
          </Panel>

          {booking.message && (
            <Panel title={v.messageTitle}>
              <p className="whitespace-pre-line text-sm text-slate-700">{booking.message}</p>
            </Panel>
          )}

          {answers.length > 0 && (
            <Panel title={v.answersTitle}>
              <DefList items={answers.map((a) => [a.question, a.answer] as [string, string])} />
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title={v.guestTitle}>
            <Person name={booking.tourist.name} sub={b.people_n(booking.people)} />
            {open && (
              <a href={`tel:${booking.contactPhone}`} className={`${btnSecondary} mt-4 w-full`}>
                <Icon name="phone" className="h-4 w-4" />
                {booking.contactPhone}
              </a>
            )}
          </Panel>

          <Panel title={v.priceTitle}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{v.basePrice}</dt>
                <dd>{formatPrice(booking.totalPrice - extrasTotal)}</dd>
              </div>
              {extras.map((e) => (
                <div key={e.label} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{e.label}</dt>
                  <dd>{formatPrice(e.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-slate-100 pt-2 text-base font-semibold">
                <dt>{b.total}</dt>
                <dd>{formatPrice(booking.totalPrice)}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </PageBody>
  );
}
