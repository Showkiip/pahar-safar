import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePost, unpublishPost } from "@/actions/blog";
import { AdminShell } from "@/components/admin-shell";
import { ActionButton } from "@/components/form";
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
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) notFound();
  const { saved } = await searchParams;
  const isPublished = post.status === "PUBLISHED";
  const notice = saved === "published" && isPublished ? b.nowPublished : saved === "draft" ? b.saved : "";

  return (
    <AdminShell active="blog">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/blog" className="text-sm font-semibold text-accent hover:underline">
          {b.backToList}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/blog/${post.slug}`} target="_blank" className="text-sm font-semibold text-accent hover:underline">
            {isPublished ? b.view : b.previewDraft}
          </Link>
          {isPublished ? (
            <ActionButton action={unpublishPost.bind(null, post.id)}>{b.unpublish}</ActionButton>
          ) : (
            <ActionButton action={deletePost.bind(null, post.id)}>{b.remove}</ActionButton>
          )}
        </div>
      </div>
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
