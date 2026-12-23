import type { ListingStatus, Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { approveListing, deleteListing, rejectListing } from "@/actions/admin";
import { ActionDialog } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, RowActions, TableToolbar, TablePager, Td, Th, TONE, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.listings, robots: { index: false } };

const PAGE_SIZE = 25;
const STATUS: Record<string, ListingStatus | undefined> = { pending: "PENDING", live: "LIVE", draft: "DRAFT", all: undefined };

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminListingsPage({ searchParams }: Props) {
  const me = await requirePermission("listings.review", "/admin/listings");
  const canDelete = can(me.role, "records.delete");
  const a = t.admin;
  const al = a.listingAdmin;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const { q, page } = listParams(sp);

  // Custom-trip listings are hidden holders for offers, not real listings.
  const search: Prisma.ListingWhereInput = {
    status: { not: "CUSTOM" },
    ...(q && { OR: [{ title: { contains: q } }, { vendor: { displayName: { contains: q } } }] }),
  };
  const where: Prisma.ListingWhereInput = { ...search, ...(STATUS[status] && { status: STATUS[status] }) };
  const [listings, total, counts] = await Promise.all([
    prisma.listing.findMany({
      where,
      // The queue is oldest first; other tabs show the latest changes first.
      orderBy: { updatedAt: status === "pending" ? "asc" : "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { vendor: { select: { id: true, displayName: true, verificationStatus: true } }, category: true, location: true },
    }),
    prisma.listing.count({ where }),
    prisma.listing.groupBy({ by: ["status"], where: search, _count: true }),
  ]);
  const countFor = (key: string) =>
    key === "all" ? counts.reduce((sum, c) => sum + c._count, 0) : (counts.find((c) => c.status === STATUS[key])?._count ?? 0);
  const tabLabel = (key: string) => (key === "all" ? a.reviewAdmin.all : a.listingStatus[key as keyof typeof a.listingStatus]);

  return (
    <AdminShell active="listings">
      <DataTable
        empty={listings.length === 0}
        toolbar={
          <TableToolbar base="/admin/listings" current={status} q={q} tabs={Object.keys(STATUS).map((key) => ({ value: key, label: tabLabel(key), count: countFor(key) }))} />
        }
        head={
          <>
            <Th>{al.title}</Th>
            <Th>{a.vendorLabel}</Th>
            <Th>{al.price}</Th>
            <Th>{a.users.status}</Th>
            <Th>{al.updated}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/listings?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {listings.map((listing) => {
          const vendorApproved = listing.vendor.verificationStatus === "APPROVED";
          const cover = listing.photos[0];
          return (
            <Tr key={listing.id}>
              <Td>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-11 w-16 flex-none overflow-hidden rounded-md bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnail of an uploaded file */}
                    {cover && <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/listings/${listing.id}`} className="block max-w-xs truncate font-medium text-slate-900 hover:text-accent hover:underline">
                      {listing.title}
                    </Link>
                    <p className="truncate text-xs text-slate-500">
                      {t.categories[listing.category.key].name} · {listing.location.name}
                    </p>
                  </div>
                </div>
              </Td>
              <Td>
                <p className="max-w-[12rem] truncate font-medium text-slate-900">{listing.vendor.displayName}</p>
                <p className={`text-xs ${vendorApproved ? "text-slate-500" : "text-red-600"}`}>{a.verification[listing.vendor.verificationStatus]}</p>
              </Td>
              <Td className="whitespace-nowrap">{listing.startingPrice !== null ? formatPrice(listing.startingPrice) : a.ui.none}</Td>
              <Td>
                <Badge tone={TONE.listing[listing.status]}>{a.listingStatus[listing.status.toLowerCase() as keyof typeof a.listingStatus]}</Badge>
              </Td>
              <Td className="whitespace-nowrap">{formatDate(listing.updatedAt)}</Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/admin/listings/${listing.id}`} icon="view" label={a.ui.view} />
                  <IconLink href={`/listing/${listing.slug}`} icon="external" label={a.ui.openOnSite} external />
                  {listing.status === "PENDING" && vendorApproved && (
                    <ActionDialog action={approveListing.bind(null, listing.id)} icon="check" tone="primary" label={a.approve} title={al.approveTitle} body={al.approveBody} success={al.approved} />
                  )}
                  {listing.status !== "DRAFT" && (
                    <ActionDialog
                      action={rejectListing.bind(null, listing.id)}
                      icon={listing.status === "PENDING" ? "x" : "offline"}
                      tone="danger"
                      label={listing.status === "PENDING" ? a.reject : a.takeOffline}
                      title={listing.status === "PENDING" ? al.rejectTitle : al.offlineTitle}
                      body={listing.status === "PENDING" ? al.rejectBody : al.offlineBody}
                      reason
                      success={al.rejected}
                    />
                  )}
                  {canDelete && (
                    <ActionDialog
                      action={deleteListing.bind(null, listing.id)}
                      icon="trash"
                      tone="danger"
                      label={a.ui.delete}
                      title={al.deleteTitle}
                      body={`${al.deleteBody} ${a.ui.cannotUndo}`}
                      success={al.deleted}
                    />
                  )}
                </RowActions>
              </Td>
            </Tr>
          );
        })}
      </DataTable>
    </AdminShell>
  );
}
