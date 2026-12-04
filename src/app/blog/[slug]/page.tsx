import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ArticleBody, TableOfContents } from "@/components/article-body";
import { JsonLd } from "@/components/json-ld";
import { ListingGrid } from "@/components/listing-card";
import { Photo } from "@/components/photo";
import { PostGrid } from "@/components/post-card";
import { pageClass } from "@/components/ui";
import { parseArticle, TOPIC_SLUGS, wordCount } from "@/lib/blog";
import { getPostBySlug, getRelatedPosts } from "@/lib/blog-queries";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { searchListings } from "@/lib/queries";
import { absoluteUrl, DEFAULT_REGION_PATH, SITE_URL } from "@/lib/seo";
import { recordImpressions } from "@/lib/stats";
import { t } from "@/lib/strings";

type Props = { params: Promise<{ slug: string }> };

const DAY = 86_400_000;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPostBySlug((await params).slug);
  if (!post || post.status !== "PUBLISHED") return { robots: { index: false } };

  const title = post.metaTitle ?? post.title;
  const description = post.metaDescription ?? post.excerpt;
  const url = `/blog/${post.slug}`;
  const images = post.coverPhoto ? [{ url: post.coverPhoto, alt: post.coverAlt ?? post.title }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url, types: { "application/rss+xml": "/blog/feed.xml" } },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      images,
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.authorName],
      section: t.blog.topics[post.topic].name,
    },
    twitter: { card: "summary_large_image", title, description, images: post.coverPhoto ? [post.coverPhoto] : undefined },
  };
}

async function viewerIsAdmin() {
  const session = await auth();
  if (!session?.user?.id) return false;
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  return user?.role === "ADMIN";
}

export default async function BlogPostPage({ params }: Props) {
  const post = await getPostBySlug((await params).slug);
  if (!post) notFound();
  const isDraft = post.status !== "PUBLISHED";
  if (isDraft && !(await viewerIsAdmin())) notFound();

  const b = t.blog;
  const blocks = parseArticle(post.body);
  const published = post.publishedAt ?? post.createdAt;
  const showUpdated = post.updatedAt.getTime() - published.getTime() > DAY;
  const topicHref = `/blog/topic/${TOPIC_SLUGS[post.topic]}`;
  const topicName = b.topics[post.topic].name;

  const [listings, related] = await Promise.all([
    searchListings({ location: post.location?.path, category: post.category?.slug, pageSize: 4 }),
    getRelatedPosts(post, 3),
  ]);
  if (!isDraft) await recordImpressions(listings.items.map((l) => l.id));

  const seeAllHref = `/${post.location?.path ?? DEFAULT_REGION_PATH}${post.category ? `/${post.category.slug}` : ""}`;
  const crumbs = [
    { name: t.nav.home, href: "/" },
    { name: t.nav.blog, href: "/blog" },
    { name: topicName, href: topicHref },
    { name: post.title, href: `/blog/${post.slug}` },
  ];
  const publisher = { "@type": "Organization", name: t.brand, url: SITE_URL };

  return (
    <div className={`${pageClass} py-6`}>
      {!isDraft && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "BlogPosting",
                headline: post.title,
                description: post.metaDescription ?? post.excerpt,
                image: post.coverPhoto ? [absoluteUrl(post.coverPhoto)] : undefined,
                datePublished: published.toISOString(),
                dateModified: post.updatedAt.toISOString(),
                author: post.authorName === b.team ? publisher : { "@type": "Person", name: post.authorName },
                publisher,
                mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(`/blog/${post.slug}`) },
                articleSection: topicName,
                wordCount: wordCount(post.body),
                inLanguage: "en",
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.href) })),
              },
            ],
          }}
        />
      )}

      {isDraft && (
        <p role="status" className="mb-4 flex flex-wrap justify-between gap-2 rounded-md bg-accent-soft px-3 py-2 text-sm text-accent-dark">
          <span>{b.draftBanner}</span>
          <Link href={`/admin/blog/${post.id}/edit`} className="font-semibold underline">
            {b.editPost}
          </Link>
        </p>
      )}

      <article className="mx-auto max-w-3xl">
        <nav aria-label={b.breadcrumb} className="text-sm text-muted">
          <Link href="/" className="hover:underline">
            {t.nav.home}
          </Link>
          {" / "}
          <Link href="/blog" className="hover:underline">
            {t.nav.blog}
          </Link>
          {" / "}
          <Link href={topicHref} className="hover:underline">
            {topicName}
          </Link>
        </nav>

        <h1 className="mt-3 text-3xl font-bold leading-tight">{post.title}</h1>
        <p className="mt-3 text-sm text-muted">
          {b.by} <span className="font-medium text-ink">{post.authorName}</span>
          {" · "}
          <time dateTime={published.toISOString()}>{formatDate(published)}</time>
          {" · "}
          {b.readTime(post.readingMinutes)}
          {showUpdated && (
            <>
              {" · "}
              {b.updated} <time dateTime={post.updatedAt.toISOString()}>{formatDate(post.updatedAt)}</time>
            </>
          )}
        </p>

        {post.coverPhoto && (
          <div className="relative mt-5 aspect-[1200/630] overflow-hidden rounded-lg bg-gray-100">
            <Photo src={post.coverPhoto} alt={post.coverAlt ?? ""} sizes="(min-width: 800px) 768px, 100vw" eager />
          </div>
        )}

        {post.excerpt && <p className="mt-5 text-lg leading-8 text-muted">{post.excerpt}</p>}
        <TableOfContents blocks={blocks} />
        <ArticleBody blocks={blocks} />
      </article>

      {listings.items.length > 0 && (
        <section className="mt-14">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-semibold">{post.location ? b.bookIn(post.location.name) : b.bookAnywhere}</h2>
            <Link href={seeAllHref} className="whitespace-nowrap text-sm font-semibold text-accent hover:underline">
              {b.seeAll}
            </Link>
          </div>
          <ListingGrid listings={listings.items} />
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-lg font-semibold">{b.related}</h2>
          <PostGrid posts={related} />
        </section>
      )}
    </div>
  );
}
