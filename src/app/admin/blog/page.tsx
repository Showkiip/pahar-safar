import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminSearch, AdminShell, FilterChips } from "@/components/admin-shell";
import { Pagination } from "@/components/pagination";
import { btnDark, cardClass } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requireRole } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.blog, robots: { index: false } };

const PAGE_SIZE = 30;

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminBlogPage({ searchParams }: Props) {
  await requireRole("ADMIN", "/admin/blog");
  const b = t.admin.blog;
  const sp = await searchParams;
  const status = sp.status === "draft" ? "draft" : "published";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(1, Number(sp.page) || 1), 10_000);

  const search: Prisma.PostWhereInput = q ? { title: { contains: q, mode: "insensitive" } } : {};
  const where: Prisma.PostWhereInput = { ...search, status: status === "draft" ? "DRAFT" : "PUBLISHED" };
  const [posts, total, published, drafts] = await Promise.all([
    prisma.post.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    prisma.post.count({ where }),
    prisma.post.count({ where: { ...search, status: "PUBLISHED" } }),
    prisma.post.count({ where: { ...search, status: "DRAFT" } }),
  ]);

  return (
    <AdminShell active="blog">
      <div className="mb-4 flex justify-end">
        <Link href="/admin/blog/new" className={`${btnDark} py-2`}>
          {b.newPost}
        </Link>
      </div>
      <FilterChips
        base="/admin/blog"
        current={status}
        q={q}
        options={[
          { value: "published", label: b.published, count: published },
          { value: "draft", label: b.drafts, count: drafts },
        ]}
      />
      <AdminSearch base="/admin/blog" status={status} q={q} />
      {posts.length === 0 && <p className="py-12 text-center text-muted">{t.admin.empty}</p>}
      <ul className="space-y-3">
        {posts.map((post) => (
          <li key={post.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
            <div className="min-w-0">
              <p className="font-semibold">{post.title}</p>
              <p className="mt-1 text-sm text-muted">
                {t.blog.topics[post.topic].name} · {formatDate(post.publishedAt ?? post.updatedAt)} · {post.authorName}
              </p>
            </div>
            <div className="flex gap-4 text-sm font-semibold">
              <Link href={`/blog/${post.slug}`} target="_blank" className="text-accent hover:underline">
                {post.status === "PUBLISHED" ? b.view : b.previewDraft}
              </Link>
              <Link href={`/admin/blog/${post.id}/edit`} className="text-accent hover:underline">
                {b.edit}
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={(p) => `/admin/blog?${new URLSearchParams({ status, q, page: String(p) })}`}
      />
    </AdminShell>
  );
}
