import type { Metadata } from "next";
import { AdminShell } from "@/components/admin-shell";
import { requirePermission } from "@/lib/session";
import { t } from "@/lib/strings";
import { PostForm } from "../post-form";

export const metadata: Metadata = { title: t.admin.blog.newPost, robots: { index: false } };

export default async function NewPostPage() {
  await requirePermission("blog.manage", "/admin/blog/new");
  return (
    <AdminShell active="blog" title={t.admin.blog.newPost} back={{ href: "/admin/blog", label: t.admin.blog.backToList }}>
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
