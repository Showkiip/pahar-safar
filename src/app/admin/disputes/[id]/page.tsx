import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveDispute } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, bookingRef, Callout, DefList, Panel, Person } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { disputeMessages } from "@/lib/dispute-service";
import { canResolve } from "@/lib/disputes";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.disputeAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

export default async function AdminDisputePage({ params }: Props) {
  const me = await requirePermission("disputes.manage", "/admin/disputes");
  const { id } = await params;
  const dispute = await prisma.dispute.findUnique({
    where: { id },
    include: {
      resolvedBy: { select: { name: true } },
      booking: {
        include: {
          tourist: { select: { id: true, name: true, email: true, phone: true } },
          listing: { select: { title: true, vendor: { select: { id: true, displayName: true, phone: true } } } },
          package: { select: { name: true } },
        },
      },
    },
  });
  if (!dispute) notFound();

  const a = t.admin;
  const d = a.disputeAdmin;
  const { booking } = dispute;
  const messages = await disputeMessages(booking.id);
  const resolvable = canResolve({ outcome: dispute.outcome, bookingStatus: booking.status });
  const noteBox = { label: d.noteLabel, hint: d.noteHint };

  return (
    <AdminShell
      active="disputes"
      title={`${d.title} #${bookingRef(booking.id)}`}
      back={{ href: "/admin/disputes", label: a.nav.disputes }}
      badge={
        dispute.outcome ? (
          <Badge tone={dispute.outcome === "COMPLETED" ? "green" : "red"}>{d.outcome[dispute.outcome]}</Badge>
        ) : (
          <Badge tone="violet">{d.open}</Badge>
        )
      }
      description={booking.listing.title}
      actions={
        resolvable && (
          <>
            <ActionDialog
              action={resolveDispute.bind(null, dispute.id, "COMPLETED")}
              variant="button"
              icon="check"
              tone="primary"
              label={d.resolveCompleted}
              title={d.resolveCompletedTitle}
              body={d.resolveCompletedBody}
              reason={noteBox}
              confirmLabel={d.resolveCompleted}
              success={d.resolvedToast}
            />
            <ActionDialog
              action={resolveDispute.bind(null, dispute.id, "CANCELLED")}
              variant="button"
              icon="ban"
              tone="danger"
              label={d.resolveCancelled}
              title={d.resolveCancelledTitle}
              body={d.resolveCancelledBody}
              reason={noteBox}
              confirmLabel={d.resolveCancelled}
              success={d.resolvedToast}
            />
          </>
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Callout tone="amber" title={d.reason}>
            <p className="whitespace-pre-line">{dispute.reason}</p>
            <p className="mt-2 text-xs opacity-80">{d.reportedOn(time.format(dispute.createdAt))}</p>
          </Callout>

          {dispute.outcome && (
            <Callout tone={dispute.outcome === "COMPLETED" ? "blue" : "red"} title={d.outcome[dispute.outcome]}>
              <p className="whitespace-pre-line">{dispute.note}</p>
              {dispute.resolvedAt && (
                <p className="mt-2 text-xs opacity-80">{d.resolvedBy(dispute.resolvedBy?.name ?? "—", time.format(dispute.resolvedAt))}</p>
              )}
            </Callout>
          )}

          <Panel title={d.messages}>
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500">{d.noMessages}</p>
            ) : (
              <ol className="space-y-3">
                {messages.map((m) => (
                  <li key={m.id} className={`rounded-lg border p-3 text-sm ${m.fromTraveller ? "border-sky-100 bg-sky-50/60" : "border-slate-200 bg-white"}`}>
                    <p className="mb-1 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{m.sender}</span> · {m.fromTraveller ? d.colTraveller : d.colVendor} · {time.format(m.createdAt)}
                    </p>
                    {m.body && <p className="whitespace-pre-line leading-6 text-slate-800">{m.body}</p>}
                    {m.attachments.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {m.attachments.map((file) => (
                          <li key={file.url}>
                            <a href={file.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                              {d.attachment}: {file.name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={a.ui.details}>
            <DefList
              stacked
              items={[
                [a.bookingAdmin.package, booking.package?.name ?? t.booking.customOffer],
                [a.bookingAdmin.dates, `${formatDate(booking.startDate)} – ${formatDate(booking.endDate)}`],
                [a.bookingAdmin.people, booking.people],
                [t.booking.total, formatPrice(booking.totalPrice)],
                [d.vendorDoneOn, booking.vendorDoneAt ? formatDate(booking.vendorDoneAt) : "—"],
                [a.users.status, t.booking.status[booking.status]],
                ...(can(me.role, "bookings.view")
                  ? ([
                      [
                        a.bookingAdmin.reference,
                        <Link key="booking" href={`/admin/bookings/${booking.id}`} className="text-accent hover:underline">
                          {d.viewBooking}
                        </Link>,
                      ],
                    ] as [string, React.ReactNode][])
                  : []),
              ]}
            />
          </Panel>

          <Panel title={d.colTraveller}>
            <Person
              name={booking.tourist.name}
              href={can(me.role, "users.view") ? `/admin/users/${booking.tourist.id}` : undefined}
              sub={booking.tourist.email ?? booking.tourist.phone}
            />
            <div className="mt-4">
              <DefList stacked items={[[a.bookingAdmin.contact, <a key="tel" href={`tel:${booking.contactPhone}`} className="whitespace-nowrap text-accent hover:underline">{booking.contactPhone}</a>]]} />
            </div>
          </Panel>

          <Panel title={d.colVendor}>
            <Person
              name={booking.listing.vendor.displayName}
              href={can(me.role, "vendors.manage") ? `/admin/vendors/${booking.listing.vendor.id}` : undefined}
              sub={booking.listing.vendor.phone}
            />
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
