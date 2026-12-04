import type { ListingStatus, Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { approveListing, rejectListing } from "@/actions/admin";
import { AdminSearch, AdminShell, FilterChips } from "@/components/admin-shell";
import { ActionButton, ActionForm, SubmitButton, TextInput } from "@/components/form";
import { Pagination } from "@/components/pagination";
import { btnSecondary, cardClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.listings, robots: { index: false } };

const PAGE_SIZE = 30;
const STATUS: Record<string, ListingStatus> = { pending: "PENDING", live: "LIVE", draft: "DRAFT" };

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminListingsPage({ searchParams }: Props) {
  await requireRole("ADMIN", "/admin/listings");
  const a = t.admin;
  const sp = await searchParams;
  const status = sp.status && sp.status in STATUS ? sp.status : "pending";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);

  const where: Prisma.ListingWhereInput = {
    status: STATUS[status],
    ...(q && {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { vendor: { displayName: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };
  const [listings, total, counts] = await Promise.all([
    prisma.listing.findMany({
      where,
      orderBy: { updatedAt: "asc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { vendor: true, category: true, location: true },
    }),
    prisma.listing.count({ where }),
    prisma.listing.groupBy({ by: ["status"], _count: true }),
  ]);
  const countFor = (key: string) => counts.find((c) => c.status === STATUS[key])?._count ?? 0;

  return (
    <AdminShell active="listings">
      <FilterChips
        base="/admin/listings"
        current={status}
        q={q}
        options={Object.keys(STATUS).map((key) => ({ value: key, label: a.listingStatus[key as keyof typeof a.listingStatus], count: countFor(key) }))}
      />
      <AdminSearch base="/admin/listings" status={status} q={q} />
      {listings.length === 0 && <p className="py-12 text-center text-muted">{a.empty}</p>}
      <ul className="space-y-3">
        {listings.map((listing) => {
          const vendorApproved = listing.vendor.verificationStatus === "APPROVED";
          return (
            <li key={listing.id} className={cardClass}>
              <p className="font-semibold">{listing.title}</p>
              <p className="text-sm text-muted">
                {t.categories[listing.category.key].name} · {listing.location.name}
                {listing.startingPrice !== null && ` · ${formatPrice(listing.startingPrice)}`}
              </p>
              <p className="mt-1 text-sm">
                {a.vendorLabel}: {listing.vendor.displayName} ({t.vendor.verification[listing.vendor.verificationStatus]})
              </p>
              {listing.rejectionReason && <p className="mt-1 text-sm text-danger">{listing.rejectionReason}</p>}
              {status === "pending" && !vendorApproved && <p className="mt-1 text-sm text-danger">{a.vendorNotApproved}</p>}
              <div className="mt-3 flex flex-wrap items-start gap-3">
                <Link href={`/listing/${listing.slug}`} target="_blank" className={btnSecondary}>{a.preview}</Link>
                {status === "pending" && vendorApproved && (
                  <ActionButton action={approveListing.bind(null, listing.id)} variant="primary">{a.approve}</ActionButton>
                )}
                {status !== "draft" && (
                  <ActionForm action={rejectListing.bind(null, listing.id)} className="flex-1 basis-60 space-y-2">
                    <TextInput name="reason" label={a.reason} maxLength={500} mark="required" />
                    <SubmitButton variant="secondary">{status === "pending" ? a.reject : a.takeOffline}</SubmitButton>
                  </ActionForm>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/listings?${new URLSearchParams({ status, q, page: String(p) })}`}
      />
    </AdminShell>
  );
}
