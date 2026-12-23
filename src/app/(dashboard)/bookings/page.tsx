import type { Prisma } from "@prisma/client";
import { ListingLink } from "@/components/listing-link";
import type { Metadata } from "next";
import Link from "next/link";
import { confirmBookingCompleted, reportProblem, submitReview, touristCancelBooking } from "@/actions/booking";
import { autoCompleteAt, travellerCanCancel } from "@/lib/booking-done";
import { autoCompleteBookings } from "@/lib/booking-done-service";
import { canReportProblem } from "@/lib/disputes";
import { ActionDialog } from "@/components/admin-actions";
import { Icon } from "@/components/admin-icons";
import { Badge, bookingRef, Callout, panelClass, TableToolbar, TONE } from "@/components/admin-ui";
import { EmptyState, PageBody, PageHeader } from "@/components/dashboard-ui";
import { MessageButton } from "@/components/message-button";
import { ActionForm, SelectInput, SubmitButton, TextArea } from "@/components/form";
import { Photo } from "@/components/photo";
import { btnPrimary, btnSecondary, btnSmall } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice, toDateString, todayInPakistan } from "@/lib/format";
import { asBookedExtras } from "@/lib/listing-content";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.booking.myBookings, robots: { index: false } };

const TABS = ["active", "COMPLETED", "CANCELLED", "all"] as const;
type Tab = (typeof TABS)[number];

type Props = { searchParams: Promise<{ status?: string }> };

export default async function BookingsPage({ searchParams }: Props) {
  const user = await requireUser("/bookings");
  const b = t.booking;
  const sp = await searchParams;
  await autoCompleteBookings();
  const mine: Prisma.BookingWhereInput = { touristId: user.id };
  const filters: Record<Tab, Prisma.BookingWhereInput> = {
    active: { ...mine, status: { in: ["REQUESTED", "CONFIRMED", "DISPUTED"] } },
    COMPLETED: { ...mine, status: "COMPLETED" },
    CANCELLED: { ...mine, status: "CANCELLED" },
    all: mine,
  };
  const counts = await Promise.all(TABS.map((tab) => prisma.booking.count({ where: filters[tab] })));
  const countOf = (tab: Tab) => counts[TABS.indexOf(tab)];
  const tab: Tab = TABS.find((x) => x === sp.status) ?? (countOf("active") > 0 ? "active" : "all");

  const bookings = await prisma.booking.findMany({
    where: filters[tab],
    orderBy: tab === "active" ? { startDate: "asc" } : { createdAt: "desc" },
    take: 100,
    include: {
      package: { select: { name: true } },
      review: true,
      dispute: { select: { outcome: true, note: true } },
      listing: { select: { title: true, slug: true, status: true, photos: true, vendor: { select: { displayName: true, phone: true } } } },
    },
  });
  const today = todayInPakistan();
  const now = new Date();

  return (
    <PageBody width="max-w-5xl">
      <PageHeader
        title={b.myBookings}
        description={b.myBookingsIntro}
        actions={
          <Link href="/search" className={btnSecondary}>
            <Icon name="search" className="h-4 w-4" />
            {b.browse}
          </Link>
        }
      />

      <div className={`${panelClass} mb-5 overflow-hidden`}>
        <TableToolbar base="/bookings" current={tab} search={false} tabs={TABS.map((x) => ({ value: x, label: b.tabs[x], count: countOf(x) }))} />
        {bookings.length === 0 && (
          <EmptyState icon="bookings" title={b.empty} action={<Link href="/search" className={btnPrimary}>{b.browse}</Link>} />
        )}
      </div>

      <ul className="space-y-4">
        {bookings.map((booking) => {
          const ended = toDateString(booking.endDate) <= today;
          const extras = asBookedExtras(booking.extras);
          const canCancel = travellerCanCancel(booking);
          return (
            <li key={booking.id} className={`${panelClass} overflow-hidden`}>
              <div className="flex flex-col gap-4 p-5 sm:flex-row">
                <ListingLink listing={booking.listing} className="relative block h-40 flex-none overflow-hidden rounded-lg bg-slate-100 sm:h-28 sm:w-40">
                  <Photo src={booking.listing.photos[0]} alt={booking.listing.title} sizes="160px" />
                </ListingLink>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <ListingLink listing={booking.listing} className="font-semibold text-ink hover:underline">{booking.listing.title}</ListingLink>
                      <p className="text-sm text-slate-500">
                        {booking.listing.vendor.displayName} · {booking.package?.name ?? b.customOffer} · #{bookingRef(booking.id)}
                      </p>
                    </div>
                    <Badge tone={TONE.booking[booking.status]}>{b.status[booking.status]}</Badge>
                  </div>

                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-slate-500">{t.vendor.colDates}</dt>
                      <dd className="font-medium">{formatDate(booking.startDate)} – {formatDate(booking.endDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">{b.people}</dt>
                      <dd className="font-medium">{b.people_n(booking.people)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">{b.total}</dt>
                      <dd className="font-semibold">{formatPrice(booking.totalPrice)}</dd>
                    </div>
                  </dl>
                  {extras.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">
                      {b.extrasLabel}: {extras.map((e) => `${e.label} (${formatPrice(e.amount)})`).join(", ")}
                    </p>
                  )}
                  {booking.status === "DISPUTED" && (
                    <div className="mt-3">
                      <Callout tone="amber">{b.inDispute}</Callout>
                    </div>
                  )}
                  {booking.status === "COMPLETED" && booking.dispute?.outcome === "COMPLETED" && booking.dispute.note && (
                    <div className="mt-3">
                      <Callout tone="blue">{b.resolvedCompleted(booking.dispute.note)}</Callout>
                    </div>
                  )}
                  {booking.status === "CONFIRMED" && booking.vendorDoneAt && (
                    <div className="mt-3">
                      <Callout tone="blue">{b.vendorSaysDone(formatDate(autoCompleteAt(booking.vendorDoneAt)))}</Callout>
                    </div>
                  )}
                  {booking.status === "CANCELLED" && (
                    <p className="mt-2 text-sm text-slate-500">
                      {booking.cancelledBy === "ADMIN" ? b.cancelledByAdmin : booking.cancelledBy === "VENDOR" ? b.cancelledByVendor : b.cancelledByTourist}
                      {booking.cancelReason && `: ${booking.cancelReason}`}
                    </p>
                  )}
                </div>
              </div>

              {(
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <MessageButton kind="BOOKING" refId={booking.id} className={booking.status === "CONFIRMED" && booking.listing.vendor.phone ? "" : "mr-auto"} />
                  {booking.status === "CONFIRMED" && booking.listing.vendor.phone && (
                    <a href={`tel:${booking.listing.vendor.phone}`} className={`${btnSecondary} ${btnSmall} mr-auto`}>
                      <Icon name="phone" className="h-4 w-4" />
                      {b.vendorPhone}: {booking.listing.vendor.phone}
                    </a>
                  )}
                  {booking.status === "CONFIRMED" && ended && (
                    <ActionDialog
                      action={confirmBookingCompleted.bind(null, booking.id)}
                      variant="button"
                      tone="primary"
                      icon="check"
                      label={b.markCompleted}
                      title={b.confirmTitle}
                      body={b.confirmBody}
                      confirmLabel={b.markCompleted}
                      success={b.completedToast}
                    />
                  )}
                  {canReportProblem(booking, now) && (
                    <ActionDialog
                      action={reportProblem.bind(null, booking.id)}
                      variant="button"
                      tone="danger"
                      icon="disputes"
                      dialogIcon="disputes"
                      label={b.reportProblem}
                      title={b.reportTitle}
                      body={b.reportBody}
                      reason={{ label: b.reportReasonLabel, hint: b.reportReasonHint }}
                      confirmLabel={b.reportProblem}
                      success={b.reportedToast}
                    />
                  )}
                  {canCancel && (
                    <ActionDialog
                      action={touristCancelBooking.bind(null, booking.id)}
                      variant="button"
                      tone="danger"
                      icon="x"
                      label={b.cancel}
                      title={b.cancelTitle}
                      body={b.cancelBody}
                      confirmLabel={b.cancel}
                      success={b.cancelledToast}
                    />
                  )}
                </div>
              )}

              {booking.status === "COMPLETED" && !booking.review && (
                <div className="border-t border-slate-100 bg-slate-50/60 p-5">
                  <h2 className="mb-3 text-sm font-semibold">{b.writeReview}</h2>
                  <ActionForm action={submitReview.bind(null, booking.id)} className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
                    <SelectInput
                      name="rating"
                      label={b.rating}
                      placeholder={t.wizard.select}
                      defaultValue=""
                      options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} ★` }))}
                    />
                    <TextArea name="text" label={b.reviewText} maxLength={2000} />
                    <div className="sm:col-start-2">
                      <SubmitButton>{b.submitReview}</SubmitButton>
                    </div>
                  </ActionForm>
                </div>
              )}
              {booking.review && (
                <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 text-sm">
                  <p className="font-semibold">{b.yourReview}: <span className="text-amber-500">{"★".repeat(booking.review.rating)}</span></p>
                  <p className="mt-1 text-slate-600">{booking.review.text}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </PageBody>
  );
}
