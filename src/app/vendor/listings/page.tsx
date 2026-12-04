import type { Metadata } from "next";
import Link from "next/link";
import { Photo } from "@/components/photo";
import { VendorTabs } from "@/components/vendor-tabs";
import { btnDark, btnSecondary, pageClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { requireVendor } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.vendor.dashboard, robots: { index: false } };

const TABS = ["live", "pending", "changes", "draft"] as const;
type Tab = (typeof TABS)[number];

type Props = { searchParams: Promise<{ submitted?: string; tab?: string }> };

export default async function VendorListingsPage({ searchParams }: Props) {
  const vendor = await requireVendor("/vendor/listings");
  const { submitted, tab: tabParam } = await searchParams;
  const v = t.vendor;
  const listings = await prisma.listing.findMany({
    where: { vendorId: vendor.id },
    orderBy: { updatedAt: "desc" },
    include: { bookings: { select: { status: true, cancelledBy: true } } },
  });

  const tabOf = (l: (typeof listings)[number]): Tab =>
    l.status === "LIVE" ? "live" : l.status === "PENDING" ? "pending" : l.rejectionReason ? "changes" : "draft";
  const counts = Object.fromEntries(TABS.map((tab) => [tab, listings.filter((l) => tabOf(l) === tab).length])) as Record<Tab, number>;
  const requested = TABS.find((tab) => tab === tabParam);
  const tab: Tab = requested ?? TABS.find((x) => counts[x] > 0) ?? "live";
  const shown = listings.filter((l) => tabOf(l) === tab);
  const headClass = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

  return (
    <div className="-mb-16 bg-gray-100 pb-12">
      <div className={`${pageClass} py-8`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-4xl font-normal text-gray-600">{vendor.displayName}</h1>
            <p className="mt-1 text-sm text-muted">{v.verification[vendor.verificationStatus]}</p>
            {vendor.verificationNote && <p className="text-sm text-danger">{vendor.verificationNote}</p>}
          </div>
        </div>

        <div className="mt-6"><VendorTabs active="listings" /></div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-gray-300">
          <nav className="flex gap-6 overflow-x-auto">
            {TABS.map((x) => (
              <Link
                key={x}
                href={`/vendor/listings?tab=${x}`}
                aria-current={x === tab ? "page" : undefined}
                className={`-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-sm uppercase ${
                  x === tab ? "border-accent text-ink" : "border-transparent text-gray-400"
                }`}
              >
                {v.tabs[x]}
                {counts[x] > 0 && (
                  <span className={`rounded-full px-1.5 text-xs font-semibold text-white ${x === tab ? "bg-accent" : "bg-gray-400"}`}>
                    {counts[x]}
                  </span>
                )}
              </Link>
            ))}
          </nav>
          <Link href="/vendor/listings/new" className={`${btnDark} mb-2 py-2`}>{v.createListing}</Link>
        </div>

        {submitted && <p className="mt-4 rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">{v.submitted}</p>}

        <div className="mt-6 overflow-hidden border border-gray-300 bg-white">
          {shown.length === 0 ? (
            <p className="py-16 text-center text-muted">{v.noListings}</p>
          ) : (
            <table className="w-full table-fixed text-sm">
              <thead className="border-b border-line">
                <tr>
                  <th className={headClass}>{v.colListing}</th>
                  <th className={`${headClass} hidden w-28 lg:table-cell`}>{v.colPrice}</th>
                  <th className={`${headClass} hidden w-28 md:table-cell`}>{v.colImpressions}</th>
                  <th className={`${headClass} hidden w-20 md:table-cell`}>{v.colClicks}</th>
                  <th className={`${headClass} hidden w-24 md:table-cell`}>{v.colBookings}</th>
                  <th className={`${headClass} hidden w-32 md:table-cell`}>{v.colCancellations}</th>
                  <th className={`${headClass} w-40 sm:w-48`}>{v.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((listing) => {
                  const incomplete = listing.status === "DRAFT" && !listing.rejectionReason;
                  const total = listing.bookings.length;
                  const cancelled = listing.bookings.filter((b) => b.status === "CANCELLED").length;
                  return (
                    <tr key={listing.id}>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-4">
                          <div className="relative hidden h-12 w-16 flex-none overflow-hidden rounded bg-gray-100 sm:block">
                            <Photo src={listing.photos[0]} alt="" sizes="64px" />
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-2">{listing.title}</p>
                            {listing.rejectionReason && <p className="mt-1 text-xs text-danger">{listing.rejectionReason}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-4 lg:table-cell">
                        {listing.startingPrice !== null && formatPrice(listing.startingPrice)}
                      </td>
                      <td className="hidden px-4 py-4 md:table-cell">{listing.impressions}</td>
                      <td className="hidden px-4 py-4 md:table-cell">{listing.clicks}</td>
                      <td className="hidden px-4 py-4 md:table-cell">{total}</td>
                      <td className="hidden px-4 py-4 md:table-cell">{total ? Math.round((cancelled / total) * 100) : 0} %</td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <Link
                            href={`/vendor/listings/${listing.id}/edit/${incomplete ? listing.draftStep : 1}`}
                            className={`${btnSecondary} px-3 py-1.5`}
                          >
                            {incomplete ? v.continue : v.edit}
                          </Link>
                          {listing.startingPrice !== null && listing.photos.length > 0 && (
                            <Link href={`/listing/${listing.slug}`} className={`${btnSecondary} px-3 py-1.5`}>{v.view}</Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {tab === "live" && shown.length > 0 && <p className="mt-3 text-xs text-muted">{v.editWarning}</p>}
      </div>
    </div>
  );
}
