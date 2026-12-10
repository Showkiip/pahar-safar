import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { PostForm } from "../post-form";

export const metadata: Metadata = { title: t.admin.blog.newPost, robots: { index: false } };

export default async function NewPostPage() {
  await requirePermission("blog.manage", "/admin/blog/new");
  return (
    <AdminShell active="blog">
      <Link href="/admin/blog" className="mb-4 inline-block text-sm font-semibold text-accent hover:underline">
        {t.admin.blog.backToList}
      </Link>
      <PostForm
        id={null}
        slugLocked={false}
        isPublished={false}
        values={{
          title: "",
          slug: "",
          excerpt: "",
          body: "",
          topic: "DESTINATIONS",
          locationId: "",
          categoryId: "",
          authorName: t.blog.team,
          coverPhoto: "",
          coverAlt: "",
          metaTitle: "",
          metaDescription: "",
        }}
      />
    </AdminShell>
  );
}
