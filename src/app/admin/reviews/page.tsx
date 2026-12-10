import type { Metadata } from "next";
import Link from "next/link";
import { setReviewHidden } from "@/actions/admin";
import { AdminShell, FilterChips } from "@/components/admin-shell";
import { ActionButton } from "@/components/form";
import { Pagination } from "@/components/pagination";
import { cardClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.reviews, robots: { index: false } };

const PAGE_SIZE = 30;

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

export default async function AdminReviewsPage({ searchParams }: Props) {
  await requirePermission("reviews.moderate", "/admin/reviews");
  const a = t.admin;
  const sp = await searchParams;
  const status = sp.status === "hidden" ? "hidden" : "visible";
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);
  const where = { hidden: status === "hidden" };
  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { author: { select: { name: true } }, listing: { select: { title: true, slug: true } } },
    }),
    prisma.review.count({ where }),
  ]);

  return (
    <AdminShell active="reviews">
      <FilterChips
        base="/admin/reviews"
        current={status}
        options={[
          { value: "visible", label: a.reviews.visible },
          { value: "hidden", label: a.hiddenLabel },
        ]}
      />
      {reviews.length === 0 && <p className="py-12 text-center text-muted">{a.empty}</p>}
      <ul className="space-y-3">
        {reviews.map((review) => (
          <li key={review.id} className={cardClass}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/listing/${review.listing.slug}`} target="_blank" className="font-semibold hover:underline">
                {review.listing.title}
              </Link>
              <span className="text-sm text-muted">{formatDate(review.createdAt)}</span>
            </div>
            <p className="mt-1 text-sm">★ {review.rating} · {review.author.name}</p>
            <p className="mt-1 text-sm leading-6">{review.text}</p>
            <div className="mt-3">
              <ActionButton action={setReviewHidden.bind(null, review.id, !review.hidden)}>
                {review.hidden ? a.unhide : a.hide}
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/reviews?${new URLSearchParams({ status, page: String(p) })}`}
      />
    </AdminShell>
  );
}
