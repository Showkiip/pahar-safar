import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/admin-icons";
import { Badge, DataTable, IconLink, RowActions, TableToolbar, Td, Th, Tr, type Tone } from "@/components/admin-ui";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { Photo } from "@/components/photo";
import { btnPrimary } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";
import { LEVEL_LIMITS } from "@/lib/vendor-rules";
import { listingsInUse } from "@/lib/vendor-status";

export const metadata: Metadata = { title: t.vendor.navListings, robots: { index: false } };

const TABS = ["live", "pending", "changes", "draft"] as const;
type Tab = (typeof TABS)[number];
const TAB_TONE: Record<Tab, Tone> = { live: "green", pending: "amber", changes: "red", draft: "gray" };

type Props = { searchParams: Promise<{ submitted?: string; status?: string; tab?: string; q?: string }> };

export default async function VendorListingsPage({ searchParams }: Props) {
  const vendor = await requireVendor("/vendor/listings");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const v = t.vendor;
  const listings = await prisma.listing.findMany({
    where: { vendorId: vendor.id, status: { not: "CUSTOM" }, ...(q && { title: { contains: q } }) },
    orderBy: { updatedAt: "desc" },
    include: { bookings: { select: { status: true } } },
  });

  const tabOf = (l: (typeof listings)[number]): Tab =>
    l.status === "LIVE" ? "live" : l.status === "PENDING" ? "pending" : l.rejectionReason ? "changes" : "draft";
  const counts = Object.fromEntries(TABS.map((tab) => [tab, listings.filter((l) => tabOf(l) === tab).length])) as Record<Tab, number>;
  const requested = TABS.find((tab) => tab === (sp.status ?? sp.tab));
  const tab: Tab = requested ?? TABS.find((x) => counts[x] > 0) ?? "live";
  const shown = listings.filter((l) => tabOf(l) === tab);

  return (
    <PageBody>
      <PageHeader
        title={v.navListings}
        description={
          <>
            {v.listingsIntro}{" "}
            <Link href="/vendor" className="font-medium text-accent hover:underline">
              {t.limits.usage(await listingsInUse(vendor.id), LEVEL_LIMITS[vendor.level].listings)}
            </Link>
          </>
        }
        actions={
          <Link href="/vendor/listings/new" className={btnPrimary}>
            <Icon name="plus" className="h-4 w-4" />
            {v.createListing}
          </Link>
        }
      />

      {sp.submitted && (
        <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{v.submitted}</p>
      )}

      <DataTable
        empty={shown.length === 0}
        minWidth="md:min-w-[820px]"
        toolbar={
          <TableToolbar
            base="/vendor/listings"
            current={tab}
            q={q}
            tabs={TABS.map((x) => ({ value: x, label: v.tabs[x], count: counts[x] }))}
            placeholder={t.admin.searchPlaceholder}
          />
        }
        head={
          <>
            <Th>{v.colListing}</Th>
            <Th className="hidden md:table-cell">{v.colStatus}</Th>
            <Th align="right" className="hidden md:table-cell">{v.colPrice}</Th>
            <Th align="right" className="hidden lg:table-cell">{v.colPerformance}</Th>
            <Th align="right" className="hidden md:table-cell">{v.colBookings}</Th>
            <Th align="right" className="hidden lg:table-cell">{v.colCancellations}</Th>
            <Th align="right">{v.colActions}</Th>
          </>
        }
        footer={tab === "live" && shown.length > 0 ? <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">{v.editWarning}</p> : undefined}
      >
        {shown.map((listing) => {
          const incomplete = listing.status === "DRAFT" && !listing.rejectionReason;
          const total = listing.bookings.length;
          const cancelled = listing.bookings.filter((b) => b.status === "CANCELLED").length;
          const editHref = `/vendor/listings/${listing.id}/edit/${incomplete ? listing.draftStep : 1}`;
          return (
            <Tr key={listing.id}>
              <Td className="max-w-[360px]">
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-16 flex-none overflow-hidden rounded-md bg-slate-100">
                    <Photo src={listing.photos[0]} alt="" sizes="64px" />
                  </div>
                  <div className="min-w-0">
                    <Link href={editHref} className="line-clamp-2 font-medium text-slate-900 hover:text-accent hover:underline">{listing.title}</Link>
                    {listing.rejectionReason && <p className="mt-0.5 line-clamp-2 text-xs text-red-700">{listing.rejectionReason}</p>}
                    <p className="mt-0.5 text-xs text-slate-500 md:hidden">
                      {listing.startingPrice !== null && `${formatPrice(listing.startingPrice)} · `}{v.colBookings}: {total}
                    </p>
                  </div>
                </div>
              </Td>
              <Td className="hidden md:table-cell"><Badge tone={TAB_TONE[tab]}>{v.tabs[tab]}</Badge></Td>
              <Td align="right" className="hidden whitespace-nowrap md:table-cell">{listing.startingPrice !== null ? formatPrice(listing.startingPrice) : "—"}</Td>
              <Td align="right" className="hidden whitespace-nowrap lg:table-cell">{listing.impressions} / {listing.clicks}</Td>
              <Td align="right" className="hidden md:table-cell">{total}</Td>
              <Td align="right" className="hidden lg:table-cell">{total ? Math.round((cancelled / total) * 100) : 0} %</Td>
              <Td>
                <RowActions>
                  {listing.status === "LIVE" && <IconLink href={`/listing/${listing.slug}`} icon="view" label={v.view} />}
                  <IconLink href={editHref} icon="edit" label={incomplete ? v.continue : v.edit} />
                </RowActions>
              </Td>
            </Tr>
          );
        })}
      </DataTable>
    </PageBody>
  );
}
