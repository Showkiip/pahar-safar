import { savePost } from "@/actions/blog";
import { PostEditor, type PostFormValues } from "@/components/post-editor";
import { POST_TOPICS } from "@/lib/blog";
import { getActiveCategories, getCities } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";
import { t } from "@/lib/strings";

// Loads the choices for the editor. Shared by the new and edit pages.
export async function PostForm({
  id,
  values,
  slugLocked,
  isPublished,
}: {
  id: string | null;
  values: PostFormValues;
  slugLocked: boolean;
  isPublished: boolean;
}) {
  const [cities, categories] = await Promise.all([getCities(), getActiveCategories()]);
  const locationRows = await prisma.location.findMany({
    where: { path: { in: cities.map((c) => c.path) } },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <PostEditor
      action={savePost.bind(null, id)}
      values={values}
      slugLocked={slugLocked}
      isPublished={isPublished}
      topics={POST_TOPICS.map((topic) => ({ value: topic, label: t.blog.topics[topic].name }))}
      locations={locationRows.map((l) => ({ value: l.id, label: l.name }))}
      categories={categories.map((c) => ({ value: c.id, label: t.categories[c.key].plural }))}
      siteUrl={SITE_URL}
    />
  );
}
