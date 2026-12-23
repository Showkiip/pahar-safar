import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePost, unpublishPost } from "@/actions/blog";
import { ActionDialog } from "@/components/admin-actions";
import { actionButtonClass, Icon } from "@/components/admin-icons";
import { AdminShell } from "@/components/admin-shell";
import { Badge } from "@/components/admin-ui";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { PostForm } from "../../post-form";

export const metadata: Metadata = { title: t.admin.blog.editTitle, robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditPostPage({ params, searchParams }: Props) {
  const { id } = await params;
  await requirePermission("blog.manage", `/admin/blog/${id}/edit`);
  const b = t.admin.blog;
  const ab = t.admin.blogAdmin;
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) notFound();
  const { saved } = await searchParams;
  const isPublished = post.status === "PUBLISHED";
  const notice = saved === "published" && isPublished ? b.nowPublished : saved === "draft" ? b.saved : "";

  return (
    <AdminShell
      active="blog"
      title={b.editTitle}
      back={{ href: "/admin/blog", label: b.backToList }}
      badge={isPublished ? <Badge tone="green">{b.published}</Badge> : <Badge>{t.admin.listingStatus.draft}</Badge>}
      actions={
        <>
          <Link href={`/blog/${post.slug}`} target="_blank" rel="noopener" className={actionButtonClass("neutral")}>
            <Icon name="external" className="h-4 w-4" />
            {isPublished ? b.view : b.previewDraft}
          </Link>
          {isPublished ? (
            <ActionDialog
              action={unpublishPost.bind(null, post.id)}
              variant="button"
              icon="offline"
              tone="danger"
              label={b.unpublish}
              title={ab.unpublishTitle}
              body={ab.unpublishBody}
              success={ab.moved}
            />
          ) : (
            <ActionDialog
              action={deletePost.bind(null, post.id)}
              variant="button"
              icon="trash"
              tone="danger"
              label={b.remove}
              title={ab.deleteTitle}
              body={`${ab.deleteBody} ${t.admin.ui.cannotUndo}`}
              success={ab.deleted}
              then="/admin/blog?status=draft"
            />
          )}
        </>
      }
    >
      {notice && (
        <p role="status" className="mb-4 rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">
          {notice}
        </p>
      )}
      <PostForm
        key={post.updatedAt.toISOString()}
        id={post.id}
        slugLocked={post.publishedAt !== null}
        isPublished={isPublished}
        values={{
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          body: post.body,
          topic: post.topic,
          locationId: post.locationId ?? "",
          categoryId: post.categoryId ?? "",
          authorName: post.authorName,
          coverPhoto: post.coverPhoto ?? "",
          coverAlt: post.coverAlt ?? "",
          metaTitle: post.metaTitle ?? "",
          metaDescription: post.metaDescription ?? "",
        }}
      />
    </AdminShell>
  );
}
