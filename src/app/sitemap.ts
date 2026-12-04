import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { TOPIC_SLUGS } from "@/lib/blog";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

// Lists only place and category pages that have at least one live listing.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await prisma.listing.findMany({
    where: { status: "LIVE" },
    select: { slug: true, updatedAt: true, category: { select: { slug: true } }, location: { select: { path: true } } },
  });

  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, topic: true, updatedAt: true },
  });
  const topics = [...new Set(posts.map((p) => p.topic))];

  const places = new Set<string>();
  for (const listing of listings) {
    const parts = listing.location.path.split("/");
    parts.forEach((_, i) => {
      const prefix = parts.slice(0, i + 1).join("/");
      places.add(`/${prefix}`);
      places.add(`/${prefix}/${listing.category.slug}`);
    });
  }

  return [
    { url: absoluteUrl("/") },
    ...(posts.length ? [{ url: absoluteUrl("/blog"), lastModified: posts[0].updatedAt }] : []),
    ...topics.map((topic) => ({ url: absoluteUrl(`/blog/topic/${TOPIC_SLUGS[topic]}`) })),
    ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: p.updatedAt })),
    ...[...places].map((path) => ({ url: absoluteUrl(path) })),
    ...listings.map((l) => ({ url: absoluteUrl(`/listing/${l.slug}`), lastModified: l.updatedAt })),
  ];
}
