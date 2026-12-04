import type { PostTopic } from "@prisma/client";
import Link from "next/link";
import { POST_TOPICS, TOPIC_SLUGS } from "@/lib/blog";
import { getPublishedPosts } from "@/lib/blog-queries";
import { absoluteUrl } from "@/lib/seo";
import { t } from "@/lib/strings";
import { ChipRow } from "./chips";
import { JsonLd } from "./json-ld";
import { Pagination } from "./pagination";
import { FeaturedPost, PostGrid } from "./post-card";
import { pageClass } from "./ui";

type Result = Awaited<ReturnType<typeof getPublishedPosts>>;

// Shared by /blog and /blog/topic/[topic].
export function BlogIndex({ topic, page, result }: { topic?: PostTopic; page: number; result: Result }) {
  const b = t.blog;
  const base = topic ? `/blog/topic/${TOPIC_SLUGS[topic]}` : "/blog";
  const heading = topic ? b.topics[topic].name : b.indexTitle;
  const showFeatured = !topic && page === 1 && result.items.length > 0;
  const grid = showFeatured ? result.items.slice(1) : result.items;
  const crumbs = [
    { name: t.nav.home, href: "/" },
    { name: t.nav.blog, href: "/blog" },
    ...(topic ? [{ name: heading, href: base }] : []),
  ];

  return (
    <div className={`${pageClass} py-6`}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.href) })),
            },
            {
              "@type": "Blog",
              name: heading,
              url: absoluteUrl(base),
              blogPost: result.items.map((post) => ({
                "@type": "BlogPosting",
                headline: post.title,
                url: absoluteUrl(`/blog/${post.slug}`),
                datePublished: post.publishedAt?.toISOString(),
              })),
            },
          ],
        }}
      />
      <nav aria-label={b.breadcrumb} className="text-sm text-muted">
        <Link href="/" className="hover:underline">
          {t.nav.home}
        </Link>
        {" / "}
        <Link href="/blog" className="hover:underline">
          {t.nav.blog}
        </Link>
      </nav>

      <h1 className="mt-3 text-2xl font-bold md:text-3xl">{heading}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{topic ? b.topics[topic].description : b.indexDescription}</p>

      <div className="mt-5">
        <ChipRow
          chips={[
            { href: "/blog", label: b.all, active: !topic },
            ...POST_TOPICS.map((key) => ({ href: `/blog/topic/${TOPIC_SLUGS[key]}`, label: b.topics[key].name, active: key === topic })),
          ]}
        />
      </div>

      {result.items.length === 0 && <p className="py-16 text-center text-muted">{b.empty}</p>}
      {showFeatured && (
        <div className="mt-8">
          <FeaturedPost post={result.items[0]} />
        </div>
      )}
      {grid.length > 0 && (
        <div className="mt-10">
          <PostGrid posts={grid} />
        </div>
      )}
      <Pagination page={page} pages={result.pages} hrefFor={(p) => (p === 1 ? base : `${base}?page=${p}`)} />
    </div>
  );
}

// Page 1 has no ?page= so it is never indexed twice; other pages canonicalise to themselves.
export function indexMetadata(base: string, title: string, description: string, page: number, hasPosts: boolean) {
  const canonical = page > 1 ? `${base}?page=${page}` : base;
  const fullTitle = `${title}${page > 1 ? t.blog.pageSuffix(page) : ""}`;
  return {
    title: fullTitle,
    description,
    alternates: { canonical, types: { "application/rss+xml": "/blog/feed.xml" } },
    openGraph: { title: fullTitle, description, url: canonical },
    robots: hasPosts ? undefined : { index: false, follow: true },
  };
}

export function pageNumber(value: string | undefined) {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : null;
}
