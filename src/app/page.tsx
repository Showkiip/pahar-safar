import type { CategoryKey } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { ListingGrid } from "@/components/listing-card";
import { Photo } from "@/components/photo";
import { PostGrid } from "@/components/post-card";
import { btnDark, btnPrimary, inputClass, pageClass } from "@/components/ui";
import { getLatestPosts } from "@/lib/blog-queries";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { getActiveCategories, getCities, searchListings } from "@/lib/queries";
import { DEFAULT_REGION_PATH, SITE_URL } from "@/lib/seo";
import { recordImpressions } from "@/lib/stats";
import { t } from "@/lib/strings";

export const metadata: Metadata = {
  title: { absolute: t.meta.homeTitle },
  description: t.meta.homeDescription,
  alternates: { canonical: "/" },
  openGraph: { title: t.meta.homeTitle, description: t.meta.homeDescription, url: "/" },
};

const ICONS: Partial<Record<CategoryKey, string>> = {
  STAY: "M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M3 18v2M21 18v2M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3",
  TRANSPORT: "M5 11l1.5-5A2 2 0 0 1 8.4 4.5h7.2A2 2 0 0 1 17.5 6L19 11M4 11h16a1 1 0 0 1 1 1v5H3v-5a1 1 0 0 1 1-1zM6 17v2M18 17v2M7 14h.01M17 14h.01",
  GUIDE: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5 5-2z",
};

function sectionHeader(title: string, link?: { href: string; label: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-xl font-bold">{title}</h2>
      {link && (
        <Link href={link.href} className="whitespace-nowrap text-sm font-semibold text-accent hover:underline">
          {link.label}
        </Link>
      )}
    </div>
  );
}

// Cities with live listings, busiest first, each shown with its best listing's photo.
async function getDestinations() {
  const cities = await getCities();
  const rows = await Promise.all(
    cities.map(async (city) => {
      const where = { status: "LIVE" as const, location: { OR: [{ path: city.path }, { path: { startsWith: `${city.path}/` } }] } };
      const [count, top] = await Promise.all([
        prisma.listing.count({ where }),
        prisma.listing.findFirst({ where, orderBy: [{ rankScore: "desc" }, { id: "asc" }], select: { photos: true } }),
      ]);
      return { ...city, count, photo: top?.photos[0] };
    }),
  );
  return rows.filter((row) => row.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 8);
}

export default async function HomePage() {
  const h = t.home;
  const [top, categories, cities, destinations, summary, posts] = await Promise.all([
    searchListings({ pageSize: 8 }),
    getActiveCategories(),
    getCities(),
    getDestinations(),
    prisma.listing.groupBy({ by: ["categoryId"], where: { status: "LIVE" }, _count: { _all: true }, _min: { startingPrice: true } }),
    getLatestPosts(3),
  ]);

  await recordImpressions(top.items.map((l) => l.id));

  const regionHref = `/${DEFAULT_REGION_PATH}`;
  const selectClass = `${inputClass} mt-1`;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "WebSite", name: t.brand, url: SITE_URL, inLanguage: "en" },
            { "@type": "Organization", name: t.brand, url: SITE_URL },
          ],
        }}
      />

      <section className="bg-accent-soft">
        <div className={`${pageClass} py-10 md:py-16`}>
          <h1 className="max-w-3xl text-3xl font-bold leading-tight md:text-5xl">{h.heading}</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">{h.intro}</p>
          <form action="/search" className="mt-6 grid max-w-3xl gap-3 rounded-lg bg-white p-4 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block text-sm font-medium">
              {h.where}
              <select name="location" defaultValue="" className={selectClass}>
                <option value="">{h.anywhere}</option>
                {cities.map((city) => (
                  <option key={city.path} value={city.path}>
                    {city.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium">
              {h.what}
              <select name="category" defaultValue="" className={selectClass}>
                <option value="">{h.anything}</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {t.categories[category.key].plural}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={`${btnPrimary} sm:py-[11px]`}>
              {h.find}
            </button>
          </form>
        </div>
      </section>

      <div className={`${pageClass} space-y-14 pt-10`}>
        <section>
          {sectionHeader(h.services)}
          <div className="grid gap-4 sm:grid-cols-3">
            {categories.map((category) => {
              const row = summary.find((s) => s.categoryId === category.id);
              const from = row?._min.startingPrice;
              return (
                <Link key={category.id} href={`${regionHref}/${category.slug}`} className="group rounded-lg border border-line p-5 hover:border-accent">
                  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
                    <path d={ICONS[category.key]} />
                  </svg>
                  <h3 className="mt-3 font-semibold group-hover:underline">{t.categories[category.key].plural}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted">{h.serviceText[category.key]}</p>
                  <p className="mt-3 text-sm">
                    <span className="font-medium">{t.seo.count(row?._count._all ?? 0)}</span>
                    {typeof from === "number" && <span className="text-muted"> · {h.from(formatPrice(from))}</span>}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {destinations.length > 0 && (
          <section>
            {sectionHeader(h.destinations, { href: regionHref, label: h.seeAll })}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {destinations.map((place) => (
                <Link key={place.path} href={`/${place.path}`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-100">
                    <Photo src={place.photo} alt="" sizes="(min-width: 1024px) 25vw, 50vw" />
                  </div>
                  <h3 className="mt-2 font-semibold group-hover:underline">{place.name}</h3>
                  <p className="text-sm text-muted">{t.seo.count(place.count)}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {top.items.length > 0 && (
          <section>
            {sectionHeader(h.topRated, { href: regionHref, label: h.seeAll })}
            <ListingGrid listings={top.items} />
          </section>
        )}

        <section>
          {sectionHeader(h.how)}
          <ol className="grid gap-6 sm:grid-cols-3">
            {h.steps.map((step, i) => (
              <li key={step.title}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-lg bg-accent-soft p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">{h.requestTitle}</h2>
            <p className="mt-1 text-sm text-muted">{h.requestText}</p>
          </div>
          <Link href="/requests/new" className={`${btnPrimary} whitespace-nowrap`}>
            {t.requests.post}
          </Link>
        </section>

        {posts.length > 0 && (
          <section>
            {sectionHeader(t.blog.latest, { href: "/blog", label: t.blog.allPosts })}
            <PostGrid posts={posts} />
          </section>
        )}

        <section className="flex flex-col items-start justify-between gap-4 rounded-lg border border-line p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">{h.vendorTitle}</h2>
            <p className="mt-1 text-sm text-muted">{h.vendorText}</p>
          </div>
          <Link href="/become-a-vendor" className={`${btnDark} whitespace-nowrap`}>
            {t.nav.becomeVendor}
          </Link>
        </section>
      </div>
    </>
  );
}
