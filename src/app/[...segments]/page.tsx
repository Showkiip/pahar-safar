import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChipRow } from "@/components/chips";
import { JsonLd } from "@/components/json-ld";
import { ListingGrid } from "@/components/listing-card";
import { Pagination } from "@/components/pagination";
import { PostGrid } from "@/components/post-card";
import { pageClass } from "@/components/ui";
import { getPostsForLocation } from "@/lib/blog-queries";
import { getActiveCategories, resolveSegments, searchListings } from "@/lib/queries";
import { absoluteUrl } from "@/lib/seo";
import { recordImpressions } from "@/lib/stats";
import { t } from "@/lib/strings";

type Props = { params: Promise<{ segments: string[] }>; searchParams: Promise<{ page?: string }> };

type Resolved = NonNullable<Awaited<ReturnType<typeof resolveSegments>>>;

function headingFor({ location, category }: Resolved) {
  return category
    ? t.seo.categoryIn(t.categories[category.key].plural, location.name)
    : t.seo.explore(location.name);
}

function urlFor({ location, category }: Resolved) {
  return `/${location.path}${category ? `/${category.slug}` : ""}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { segments } = await params;
  const resolved = await resolveSegments(segments);
  if (!resolved) return {};
  const heading = headingFor(resolved);
  const { total } = await searchListings({ location: resolved.location.path, category: resolved.category?.slug });
  return {
    title: heading,
    description: t.meta.pageDescription(heading.toLowerCase()),
    alternates: { canonical: urlFor(resolved) },
    // Empty combinations stay reachable but are not worth indexing.
    robots: total ? undefined : { index: false, follow: true },
  };
}

export default async function PlacePage({ params, searchParams }: Props) {
  const { segments } = await params;
  const resolved = await resolveSegments(segments);
  if (!resolved) notFound();

  const { page } = await searchParams;
  const { location, category, trail } = resolved;
  const [result, categories, guides] = await Promise.all([
    searchListings({ location: location.path, category: category?.slug, page: Math.min(Number(page) || 1, 10_000) }),
    getActiveCategories(),
    getPostsForLocation(location.path, 3),
  ]);

  await recordImpressions(result.items.map((l) => l.id));

  const heading = headingFor(resolved);
  const url = urlFor(resolved);
  const crumbs = [...trail.map((l) => ({ name: l.name, href: `/${l.path}` }))];
  if (category) crumbs.push({ name: t.categories[category.key].plural, href: url });

  return (
    <div className={`${pageClass} py-6`}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            item: absoluteUrl(c.href),
          })),
        }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/" className="hover:underline">
          {t.nav.home}
        </Link>
        {crumbs.map((c) => (
          <span key={c.href}>
            {" / "}
            <Link href={c.href} className="hover:underline">
              {c.name}
            </Link>
          </span>
        ))}
      </nav>

      <h1 className="mt-3 text-2xl font-bold">{heading}</h1>
      <p className="mt-1 text-sm text-muted">{t.seo.count(result.total)}</p>

      <div className="mt-4 space-y-3">
        <ChipRow
          chips={[
            { href: `/${location.path}`, label: t.home.all, active: !category },
            ...categories.map((c) => ({
              href: `/${location.path}/${c.slug}`,
              label: t.categories[c.key].plural,
              active: c.id === category?.id,
            })),
          ]}
        />
        {location.children.length > 0 && (
          <ChipRow
            label={t.seo.areas}
            chips={location.children.map((child) => ({
              href: `/${child.path}${category ? `/${category.slug}` : ""}`,
              label: child.name,
            }))}
          />
        )}
      </div>

      <div className="mt-8">
        {result.items.length ? (
          <ListingGrid listings={result.items} />
        ) : (
          <p className="py-16 text-center text-muted">{t.search.empty}</p>
        )}
      </div>
      <Pagination page={result.page} pages={result.pages} hrefFor={(p) => `${url}?page=${p}`} />

      {guides.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-lg font-semibold">{t.blog.placeGuides(location.name)}</h2>
          <PostGrid posts={guides} />
        </section>
      )}
    </div>
  );
}
