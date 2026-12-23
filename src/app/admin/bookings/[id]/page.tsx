import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminCancelBooking } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, bookingRef, Callout, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { asAnswers, asBookedExtras } from "@/lib/listing-content";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.bookingAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function AdminBookingPage({ params }: Props) {
  const me = await requirePermission("bookings.view", "/admin/bookings");
  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      tourist: { select: { id: true, name: true, email: true, phone: true } },
      listing: { select: { id: true, title: true, slug: true, vendor: { select: { id: true, displayName: true, phone: true } } } },
      package: { select: { name: true, tier: true } },
      offer: { select: { requestId: true } },
      review: { select: { rating: true, text: true, hidden: true } },
      dispute: { select: { id: true, outcome: true } },
    },
  });
  if (!booking) notFound();

  const a = t.admin;
  const ab = a.bookingAdmin;
  const extras = asBookedExtras(booking.extras);
  const answers = asAnswers(booking.answers);
  const open = booking.status === "REQUESTED" || booking.status === "CONFIRMED";

  return (
    <AdminShell
      active="bookings"
      title={`${ab.title} #${bookingRef(booking.id)}`}
      back={{ href: "/admin/bookings", label: a.nav.bookings }}
      badge={<Badge tone={TONE.booking[booking.status]}>{t.booking.status[booking.status]}</Badge>}
      description={booking.listing.title}
      actions={
        can(me.role, "bookings.manage") &&
        open && (
          <ActionDialog
            action={adminCancelBooking.bind(null, booking.id)}
            variant="button"
            icon="ban"
            tone="danger"
            label={ab.cancel}
            title={ab.cancelTitle}
            body={ab.cancelBody}
            reason
            success={ab.cancelled}
          />
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {booking.dispute && (
            <Callout tone="amber" title={booking.dispute.outcome ? a.disputeAdmin.outcome[booking.dispute.outcome] : a.disputeAdmin.title}>
              {can(me.role, "disputes.manage") ? (
                <Link href={`/admin/disputes/${booking.dispute.id}`} className="font-medium underline">
                  {a.disputeAdmin.title}
                </Link>
              ) : (
                booking.status === "DISPUTED" && a.disputeAdmin.open
              )}
            </Callout>
          )}
          {booking.status === "CANCELLED" && booking.cancelledBy && (
            <Callout tone="red" title={`${ab.cancelledBy}: ${ab.actors[booking.cancelledBy]}`}>
              {booking.cancelReason}
            </Callout>
          )}

          <Panel title={a.ui.details}>
            <DefList
              items={[
                [
                  a.listingAdmin.title,
                  can(me.role, "listings.review") ? (
                    <Link href={`/admin/listings/${booking.listing.id}`} className="text-accent hover:underline">
                      {booking.listing.title}
                    </Link>
                  ) : (
                    booking.listing.title
                  ),
                ],
                [ab.package, booking.package ? `${booking.package.name} · ${t.tiers[booking.package.tier]}` : null],
                [ab.dates, `${formatDate(booking.startDate)} – ${formatDate(booking.endDate)}`],
                [ab.people, booking.people],
                [ab.reference, <span key="ref" className="font-mono">#{bookingRef(booking.id)}</span>],
                ...(booking.offer
                  ? ([
                      [
                        a.nav.requests,
                        <Link key="offer" href={`/admin/requests/${booking.offer.requestId}`} className="text-accent hover:underline">
                          {ab.fromOffer}
                        </Link>,
                      ],
                    ] as [string, React.ReactNode][])
                  : []),
              ]}
            />
          </Panel>

          <Panel title={t.booking.total}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  {formatPrice(booking.unitPrice)} × {booking.units}
                </dt>
                <dd className="font-medium">{formatPrice(booking.unitPrice * booking.units)}</dd>
              </div>
              {extras.map((extra) => (
                <div key={extra.label} className="flex justify-between">
                  <dt className="text-slate-500">{extra.label}</dt>
                  <dd className="font-medium">{formatPrice(extra.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                <dt className="font-semibold">{t.booking.total}</dt>
                <dd className="font-semibold">{formatPrice(booking.totalPrice)}</dd>
              </div>
            </dl>
          </Panel>

          {(booking.message || answers.length > 0) && (
            <Panel title={ab.message}>
              {booking.message && <p className="whitespace-pre-line text-sm leading-6 text-slate-700">{booking.message}</p>}
              {answers.length > 0 && (
                <dl className="mt-4 space-y-3 text-sm">
                  {answers.map((answer) => (
                    <div key={answer.question}>
                      <dt className="text-slate-500">{answer.question}</dt>
                      <dd className="font-medium">{answer.answer}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Panel>
          )}

          {booking.review && (
            <Panel title={ab.review} actions={booking.review.hidden ? <Badge>{a.hiddenLabel}</Badge> : undefined}>
              <p className="text-sm font-semibold text-amber-600">{"★".repeat(booking.review.rating)}</p>
              <p className="mt-1 text-sm leading-6 text-slate-700">{booking.review.text}</p>
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          <Panel title={a.tourist}>
            <Person
              name={booking.tourist.name}
              href={can(me.role, "users.view") ? `/admin/users/${booking.tourist.id}` : undefined}
              sub={booking.tourist.email ?? booking.tourist.phone}
            />
            <div className="mt-4">
              <DefList stacked items={[[ab.contact, <a key="tel" href={`tel:${booking.contactPhone}`} className="whitespace-nowrap text-accent hover:underline">{booking.contactPhone}</a>]]} />
            </div>
          </Panel>

          <Panel title={a.vendorLabel}>
            <Person
              name={booking.listing.vendor.displayName}
              href={can(me.role, "vendors.manage") ? `/admin/vendors/${booking.listing.vendor.id}` : undefined}
              sub={booking.listing.vendor.phone}
            />
          </Panel>

          <Panel title={a.ui.history}>
            <ol className="space-y-3 border-l border-slate-200 pl-4 text-sm">
              <li>
                <p className="font-medium">{ab.created}</p>
                <p className="text-xs text-slate-500">{formatDate(booking.createdAt)}</p>
              </li>
              {booking.confirmedAt && (
                <li>
                  <p className="font-medium">{ab.confirmed}</p>
                  <p className="text-xs text-slate-500">{formatDate(booking.confirmedAt)}</p>
                </li>
              )}
              {booking.status !== "REQUESTED" && booking.status !== "CONFIRMED" && (
                <li>
                  <p className="font-medium">{t.booking.status[booking.status]}</p>
                  {booking.cancelledBy && <p className="text-xs text-slate-500">{ab.actors[booking.cancelledBy]}</p>}
                </li>
              )}
            </ol>
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
