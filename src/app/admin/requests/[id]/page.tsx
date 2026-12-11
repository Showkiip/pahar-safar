import type { Metadata } from "next";
import { asIdList, placeNamesFor, requestTitle } from "@/lib/trip-request-queries";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminCloseTripRequest } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { requestState } from "@/lib/trip-requests";

export const metadata: Metadata = { title: t.admin.requestAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function AdminRequestPage({ params }: Props) {
  const me = await requirePermission("requests.view", "/admin/requests");
  const { id } = await params;
  const request = await prisma.tripRequest.findUnique({
    where: { id },
    include: {
      tourist: { select: { id: true, name: true, email: true, phone: true } },
      category: true,
      location: true,
      offers: {
        orderBy: { price: "asc" },
        include: { vendor: { select: { id: true, displayName: true } }, listing: { select: { id: true, title: true } }, booking: { select: { id: true } } },
      },
      questions: { orderBy: { createdAt: "asc" }, include: { vendor: { select: { displayName: true } } } },
    },
  });
  if (!request) notFound();
  const placeNames = await placeNamesFor([request]);
  const isTour = request.category.key === "TOUR_PACKAGE";

  const a = t.admin;
  const ar = a.requestAdmin;
  const r = t.requests;
  const state = requestState(request, new Date());

  return (
    <AdminShell
      active="requests"
      title={requestTitle(request)}
      back={{ href: "/admin/requests", label: a.nav.requests }}
      badge={<Badge tone={TONE.request[state]}>{r.states[state]}</Badge>}
      description={`${formatDate(request.startDate)} – ${formatDate(request.endDate)}`}
      actions={
        can(me.role, "requests.manage") &&
        request.status === "OPEN" && (
          <ActionDialog
            action={adminCloseTripRequest.bind(null, request.id)}
            variant="button"
            icon="ban"
            tone="danger"
            label={ar.close}
            title={ar.closeTitle}
            body={ar.closeBody}
            reason
            success={ar.closed}
          />
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title={a.bookingAdmin.message}>
            <p className="whitespace-pre-line text-sm leading-6 text-slate-700">{request.note}</p>
          </Panel>

          <Panel title={`${ar.offers} (${request.offers.length})`} flush>
            {request.offers.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{ar.noOffers}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {request.offers.map((offer) => (
                  <li key={offer.id} className="px-5 py-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        {can(me.role, "vendors.manage") ? (
                          <Link href={`/admin/vendors/${offer.vendor.id}`} className="font-medium text-slate-900 hover:text-accent hover:underline">
                            {offer.vendor.displayName}
                          </Link>
                        ) : (
                          <p className="font-medium text-slate-900">{offer.vendor.displayName}</p>
                        )}
                        <p className="truncate text-xs text-slate-500">{offer.listing.title}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold">{formatPrice(offer.price)}</span>
                        <Badge tone={TONE.offer[offer.status]}>{ar.offerStatus[offer.status]}</Badge>
                        {offer.booking && (
                          <Link href={`/admin/bookings/${offer.booking.id}`} className="text-xs font-semibold text-accent hover:underline">
                            {a.bookingAdmin.title}
                          </Link>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-3 text-slate-600">{offer.note}</p>
                    {offer.itinerary && <p className="mt-2 whitespace-pre-line rounded bg-slate-50 p-2 text-slate-600">{offer.itinerary}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`${r.questions.vendorTitle} (${request.questions.length})`} flush>
            {request.questions.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{r.questions.none}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {request.questions.map((item) => (
                  <li key={item.id} className="px-5 py-4 text-sm">
                    <p className="text-xs text-slate-500">
                      {item.vendor.displayName} · {formatDate(item.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-900">{item.question}</p>
                    <p className="mt-2 whitespace-pre-line text-slate-600">{item.answer ?? r.questions.waiting}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title={a.ui.details}>
            <DefList
              items={[
                [a.listingAdmin.category, isTour ? r.kinds.TOUR.title : t.categories[request.category.key].name],
                [a.listingAdmin.place, request.location.name],
                ...(isTour
                  ? ([
                      [r.placesLabel, asIdList(request.places).map((id) => placeNames[id]).filter(Boolean).join(", ")],
                      [r.includesLabel, asIdList(request.services).map((x) => r.serviceNames[x as keyof typeof r.serviceNames] ?? x).join(", ")],
                      [r.stayLevel, request.stayLevel ? r.stayLevels[request.stayLevel] : r.stayLevelAny],
                    ] as [string, string][])
                  : []),
                [a.bookingAdmin.dates, `${formatDate(request.startDate)} – ${formatDate(request.endDate)}`],
                [a.bookingAdmin.people, request.people],
                [ar.budget, request.budget ? formatPrice(request.budget) : null],
                [ar.expires, formatDate(request.expiresAt)],
                [a.bookingAdmin.created, formatDate(request.createdAt)],
              ]}
            />
          </Panel>
          <Panel title={a.tourist}>
            <Person
              name={request.tourist.name}
              href={can(me.role, "users.view") ? `/admin/users/${request.tourist.id}` : undefined}
              sub={request.tourist.email ?? request.tourist.phone}
            />
            <div className="mt-4">
              <DefList items={[[a.bookingAdmin.contact, request.contactPhone]]} />
            </div>
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
