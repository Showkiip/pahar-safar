import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { deleteReview, setReviewHidden } from "@/actions/admin";
import { ActionDialog, QuickAction } from "@/components/admin-actions";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, Person, RowActions, TableToolbar, TablePager, Td, Th, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.reviews, robots: { index: false } };

const PAGE_SIZE = 25;
const FILTERS = ["visible", "hidden", "all"] as const;

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminReviewsPage({ searchParams }: Props) {
  const me = await requirePermission("reviews.moderate", "/admin/reviews");
  const canDelete = can(me.role, "records.delete");
  const a = t.admin;
  const ar = a.reviewAdmin;
  const sp = await searchParams;
  const status = FILTERS.find((f) => f === sp.status) ?? "visible";
  const { q, page } = listParams(sp);

  const search: Prisma.ReviewWhereInput = q
    ? { OR: [{ text: { contains: q } }, { listing: { title: { contains: q } } }, { author: { name: { contains: q } } }] }
    : {};
  const where: Prisma.ReviewWhereInput = { ...search, ...(status !== "all" && { hidden: status === "hidden" }) };
  const [reviews, total, counts] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { author: { select: { name: true, email: true } }, listing: { select: { id: true, title: true, slug: true, status: true } } },
    }),
    prisma.review.count({ where }),
    prisma.review.groupBy({ by: ["hidden"], where: search, _count: true }),
  ]);
  const countFor = (hidden: boolean) => counts.find((c) => c.hidden === hidden)?._count ?? 0;
  const tabs = [
    { value: "visible", label: a.reviews.visible, count: countFor(false) },
    { value: "hidden", label: a.hiddenLabel, count: countFor(true) },
    { value: "all", label: ar.all, count: countFor(false) + countFor(true) },
  ];

  return (
    <AdminShell active="reviews">
      <DataTable
        empty={reviews.length === 0}
        minWidth="min-w-[900px]"
        toolbar={<TableToolbar base="/admin/reviews" current={status} q={q} tabs={tabs} />}
        head={
          <>
            <Th className="w-[40%]">{ar.review}</Th>
            <Th>{a.listingAdmin.title}</Th>
            <Th>{ar.author}</Th>
            <Th>{a.bookingAdmin.created}</Th>
            <Th>{a.users.status}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/reviews?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {reviews.map((review) => (
          <Tr key={review.id}>
            <Td>
              <p className="text-sm text-amber-500" aria-label={`${ar.rating} ${review.rating}/5`}>
                {"★".repeat(review.rating)}
                <span className="text-slate-300">{"★".repeat(5 - review.rating)}</span>
              </p>
              <p className="mt-0.5 line-clamp-2 text-slate-700" title={review.text}>
                {review.text}
              </p>
            </Td>
            <Td>
              <Link href={`/admin/listings/${review.listing.id}`} className="block max-w-[14rem] truncate font-medium text-slate-900 hover:text-accent hover:underline">
                {review.listing.title}
              </Link>
            </Td>
            <Td>
              <Person name={review.author.name} avatar={false} sub={review.author.email} />
            </Td>
            <Td className="whitespace-nowrap">{formatDate(review.createdAt)}</Td>
            <Td>{review.hidden ? <Badge>{a.hiddenLabel}</Badge> : <Badge tone="green">{a.reviews.visible}</Badge>}</Td>
            <Td align="right">
              <RowActions>
                {review.listing.status !== "CUSTOM" && <IconLink href={`/listing/${review.listing.slug}#reviews`} icon="external" label={a.ui.openOnSite} external />}
                <QuickAction
                  action={setReviewHidden.bind(null, review.id, !review.hidden)}
                  icon={review.hidden ? "view" : "hide"}
                  label={review.hidden ? a.unhide : a.hide}
                  success={review.hidden ? ar.shown : ar.hidden}
                />
                {canDelete && (
                  <ActionDialog
                    action={deleteReview.bind(null, review.id)}
                    icon="trash"
                    tone="danger"
                    label={a.ui.delete}
                    title={ar.deleteTitle}
                    body={`${ar.deleteBody} ${a.ui.cannotUndo}`}
                    success={ar.deleted}
                  />
                )}
              </RowActions>
            </Td>
          </Tr>
        ))}
      </DataTable>
    </AdminShell>
  );
}
