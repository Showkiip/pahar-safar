import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { approveListing, deleteListing, rejectListing } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { actionButtonClass, Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge, Callout, DefList, Panel, Person, TONE } from "@/components/admin-ui";
import { RichText } from "@/components/rich-text";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.listingAdmin.title, robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function AdminListingPage({ params }: Props) {
  const me = await requirePermission("listings.review", "/admin/listings");
  const { id } = await params;
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: {
      vendor: { select: { id: true, displayName: true, verificationStatus: true, user: { select: { id: true, email: true, phone: true } } } },
      category: true,
      location: true,
      packages: { orderBy: { price: "asc" } },
      bookings: { orderBy: { createdAt: "desc" }, take: 6, include: { tourist: { select: { name: true } } } },
      _count: { select: { bookings: true, reviews: true } },
    },
  });
  if (!listing) notFound();

  const a = t.admin;
  const al = a.listingAdmin;
  const statusKey = listing.status.toLowerCase() as keyof typeof a.listingStatus;
  const vendorApproved = listing.vendor.verificationStatus === "APPROVED";
  const pending = listing.status === "PENDING";

  return (
    <AdminShell
      active="listings"
      title={listing.title}
      back={{ href: "/admin/listings", label: a.nav.listings }}
      badge={<Badge tone={TONE.listing[listing.status]}>{a.listingStatus[statusKey]}</Badge>}
      description={`${t.categories[listing.category.key].name} · ${listing.location.name}`}
      actions={
        <>
          <Link href={`/listing/${listing.slug}`} target="_blank" rel="noopener" className={actionButtonClass("neutral")}>
            <Icon name="external" className="h-4 w-4" />
            {a.ui.openOnSite}
          </Link>
          {can(me.role, "records.delete") && (
            <ActionDialog
              action={deleteListing.bind(null, listing.id)}
              variant="button"
              icon="trash"
              tone="danger"
              label={a.ui.delete}
              title={al.deleteTitle}
              body={`${al.deleteBody} ${a.ui.cannotUndo}`}
              success={al.deleted}
              then="/admin/listings"
            />
          )}
          {listing.status !== "DRAFT" && (
            <ActionDialog
              action={rejectListing.bind(null, listing.id)}
              variant="button"
              icon={pending ? "x" : "offline"}
              tone="danger"
              label={pending ? a.reject : a.takeOffline}
              title={pending ? al.rejectTitle : al.offlineTitle}
              body={pending ? al.rejectBody : al.offlineBody}
              reason
              success={al.rejected}
            />
          )}
          {pending && vendorApproved && (
            <ActionDialog
              action={approveListing.bind(null, listing.id)}
              variant="button"
              icon="check"
              tone="primary"
              label={a.approve}
              title={al.approveTitle}
              body={al.approveBody}
              success={al.approved}
            />
          )}
        </>
      }
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {pending && !vendorApproved && <Callout tone="amber">{a.vendorNotApproved}</Callout>}
          {listing.rejectionReason && <Callout tone="red">{listing.rejectionReason}</Callout>}

          <Panel title={`${al.photos} (${listing.photos.length})`}>
            {listing.photos.length === 0 ? (
              <p className="text-sm text-slate-500">{al.noPhotos}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {listing.photos.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noopener" className="block aspect-[4/3] overflow-hidden rounded-lg bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo, shown as is */}
                    <img src={src} alt={`${listing.title} ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                  </a>
                ))}
              </div>
            )}
          </Panel>

          <Panel title={al.description}>
            {listing.description ? (
              <div className="prose-sm text-sm leading-6 text-slate-700">
                <RichText text={listing.description} />
              </div>
            ) : (
              <p className="text-sm text-slate-500">{al.noDescription}</p>
            )}
          </Panel>

          <Panel title={al.packages} flush>
            {listing.packages.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.dash.nothing}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {listing.packages.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-4 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {p.name} <span className="font-normal text-slate-500">· {t.tiers[p.tier]}</span>
                      </p>
                      <p className="line-clamp-2 text-xs text-slate-500">{p.details}</p>
                    </div>
                    <div className="flex flex-none items-center gap-2">
                      {!p.active && <Badge>{al.inactive}</Badge>}
                      <span className="font-semibold">{formatPrice(p.price)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={`${al.bookings} (${listing._count.bookings})`} flush>
            {listing.bookings.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500">{a.dash.nothing}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {listing.bookings.map((b) => (
                  <li key={b.id}>
                    <Link href={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{b.tourist.name}</p>
                        <p className="text-xs text-slate-500">{formatDate(b.startDate)}</p>
                      </div>
                      <div className="flex flex-none items-center gap-3">
                        <span className="font-medium">{formatPrice(b.totalPrice)}</span>
                        <Badge tone={TONE.booking[b.status]}>{t.booking.status[b.status]}</Badge>
                      </div>
                    </Link>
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
                [al.category, t.categories[listing.category.key].name],
                [al.place, listing.location.name],
                [al.price, listing.startingPrice !== null ? formatPrice(listing.startingPrice) : null],
                [al.rating, listing.reviewCount ? `★ ${listing.ratingAvg.toFixed(1)} (${listing.reviewCount})` : null],
                [al.created, formatDate(listing.createdAt)],
                [al.updated, formatDate(listing.updatedAt)],
              ]}
            />
          </Panel>

          <Panel title={al.stats}>
            <div className="grid grid-cols-2 gap-3 text-center">
              {[
                [al.impressions, listing.impressions],
                [al.clicks, listing.clicks],
                [al.bookings, listing._count.bookings],
                [al.reviews, listing._count.reviews],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-slate-50 px-3 py-3">
                  <p className="text-lg font-semibold text-slate-900">{value}</p>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={a.vendorLabel}>
            <Person
              name={listing.vendor.displayName}
              href={can(me.role, "vendors.manage") ? `/admin/vendors/${listing.vendor.id}` : undefined}
              sub={listing.vendor.user.email ?? listing.vendor.user.phone}
            />
            <div className="mt-3">
              <Badge tone={TONE.verification[listing.vendor.verificationStatus]}>{a.verification[listing.vendor.verificationStatus]}</Badge>
            </div>
          </Panel>
        </div>
      </div>
    </AdminShell>
  );
}
