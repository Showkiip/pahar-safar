import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { deletePost, unpublishPost } from "@/actions/blog";
import { ActionDialog } from "@/components/admin-actions";
import { actionButtonClass, Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge, DataTable, IconLink, listParams, RowActions, TableToolbar, TablePager, Td, Th, Tr } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.admin.nav.blog, robots: { index: false } };

const PAGE_SIZE = 25;

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function AdminBlogPage({ searchParams }: Props) {
  await requirePermission("blog.manage", "/admin/blog");
  const a = t.admin;
  const b = a.blog;
  const ab = a.blogAdmin;
  const sp = await searchParams;
  const status = sp.status === "draft" ? "draft" : "published";
  const { q, page } = listParams(sp);

  const search: Prisma.PostWhereInput = q ? { OR: [{ title: { contains: q } }, { authorName: { contains: q } }] } : {};
  const where: Prisma.PostWhereInput = { ...search, status: status === "draft" ? "DRAFT" : "PUBLISHED" };
  const [posts, total, published, drafts] = await Promise.all([
    prisma.post.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    prisma.post.count({ where }),
    prisma.post.count({ where: { ...search, status: "PUBLISHED" } }),
    prisma.post.count({ where: { ...search, status: "DRAFT" } }),
  ]);

  return (
    <AdminShell
      active="blog"
      actions={
        <Link href="/admin/blog/new" className={actionButtonClass("primary")}>
          <Icon name="plus" className="h-4 w-4" />
          {b.newPost}
        </Link>
      }
    >
      <DataTable
        empty={posts.length === 0}
        toolbar={
          <TableToolbar
            base="/admin/blog"
            current={status}
            q={q}
            tabs={[
              { value: "published", label: b.published, count: published },
              { value: "draft", label: b.drafts, count: drafts },
            ]}
          />
        }
        head={
          <>
            <Th>{b.fields.title}</Th>
            <Th>{ab.topic}</Th>
            <Th>{ab.author}</Th>
            <Th>{a.users.status}</Th>
            <Th>{ab.updated}</Th>
            <Th align="right">{a.ui.actions}</Th>
          </>
        }
        footer={<TablePager page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/blog?${new URLSearchParams({ status, q, page: String(p) })}`} />}
      >
        {posts.map((post) => {
          const live = post.status === "PUBLISHED";
          return (
            <Tr key={post.id}>
              <Td>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-11 w-16 flex-none overflow-hidden rounded-md bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnail of an uploaded file */}
                    {post.coverPhoto && <img src={post.coverPhoto} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/blog/${post.id}/edit`} className="block max-w-md truncate font-medium text-slate-900 hover:text-accent hover:underline">
                      {post.title}
                    </Link>
                    <p className="truncate font-mono text-xs text-slate-500">/blog/{post.slug}</p>
                  </div>
                </div>
              </Td>
              <Td className="whitespace-nowrap">{t.blog.topics[post.topic].name}</Td>
              <Td className="whitespace-nowrap">{post.authorName}</Td>
              <Td>{live ? <Badge tone="green">{b.published}</Badge> : <Badge>{a.listingStatus.draft}</Badge>}</Td>
              <Td className="whitespace-nowrap">{formatDate(post.updatedAt)}</Td>
              <Td align="right">
                <RowActions>
                  <IconLink href={`/blog/${post.slug}`} icon={live ? "external" : "view"} label={live ? b.view : b.previewDraft} external />
                  <IconLink href={`/admin/blog/${post.id}/edit`} icon="edit" label={b.edit} />
                  {live ? (
                    <ActionDialog action={unpublishPost.bind(null, post.id)} icon="offline" tone="danger" label={b.unpublish} title={ab.unpublishTitle} body={ab.unpublishBody} success={ab.moved} />
                  ) : (
                    <ActionDialog
                      action={deletePost.bind(null, post.id)}
                      icon="trash"
                      tone="danger"
                      label={b.remove}
                      title={ab.deleteTitle}
                      body={`${ab.deleteBody} ${a.ui.cannotUndo}`}
                      success={ab.deleted}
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
