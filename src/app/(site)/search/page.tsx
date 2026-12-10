import type { Metadata } from "next";
import Link from "next/link";
import { ListingGrid } from "@/components/listing-card";
import { Pagination } from "@/components/pagination";
import { btnPrimary, btnSecondary, inputClass, pageClass } from "@/components/ui";
import { getActiveCategories, getCities, searchListings } from "@/lib/queries";
import { recordImpressions } from "@/lib/stats";
import { t } from "@/lib/strings";

export const metadata: Metadata = {
  title: t.meta.searchTitle,
  alternates: { canonical: "/search" },
  robots: { index: false, follow: true },
};

type RawParams = Record<string, string | string[] | undefined>;

function first(params: RawParams, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function number(text: string) {
  if (!text) return undefined;
  const n = Number(text);
  return Number.isInteger(n) && n >= 0 && n <= 100_000_000 ? n : undefined;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const params = await searchParams;
  const s = t.search;
  const [categories, cities] = await Promise.all([getActiveCategories(), getCities()]);

  const q = first(params, "q").slice(0, 100);
  const categoryParam = first(params, "category");
  const category = categories.some((c) => c.slug === categoryParam) ? categoryParam : "";
  const locationParam = first(params, "location");
  const location = cities.some((c) => c.path === locationParam) ? locationParam : "";
  const minPrice = number(first(params, "minPrice"));
  const maxPrice = number(first(params, "maxPrice"));
  const ratingValue = number(first(params, "minRating"));
  const minRating = ratingValue && ratingValue <= 5 ? ratingValue : undefined;
  const sortParam = first(params, "sort");
  const sort = sortParam in s.sortOptions ? sortParam : "rank";
  const page = Math.min(number(first(params, "page")) || 1, 10_000);

  const result = await searchListings({
    q,
    category: category || undefined,
    location: location || undefined,
    minPrice,
    maxPrice,
    minRating,
    sort,
    page,
  });

  await recordImpressions(result.items.map((l) => l.id));

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ q, category, location, sort })) if (value) query.set(key, value);
  if (minPrice !== undefined) query.set("minPrice", String(minPrice));
  if (maxPrice !== undefined) query.set("maxPrice", String(maxPrice));
  if (minRating !== undefined) query.set("minRating", String(minRating));
  const hrefFor = (p: number) => {
    const next = new URLSearchParams(query);
    next.set("page", String(p));
    return `/search?${next}`;
  };

  const labelClass = "mb-1 block text-xs font-medium text-muted";

  return (
    <div className={`${pageClass} py-6`}>
      <h1 className="text-2xl font-bold">{q ? s.resultsFor(q) : s.allResults}</h1>
      <p className="mt-1 text-sm text-muted">{t.seo.count(result.total)}</p>

      <form action="/search" className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6">
        <input type="hidden" name="q" value={q} />
        <div>
          <label htmlFor="category" className={labelClass}>{s.category}</label>
          <select id="category" name="category" defaultValue={category} className={inputClass}>
            <option value="">{s.anyCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{t.categories[c.key].plural}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="location" className={labelClass}>{s.location}</label>
          <select id="location" name="location" defaultValue={location} className={inputClass}>
            <option value="">{s.anyLocation}</option>
            {cities.map((c) => (
              <option key={c.path} value={c.path}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="minPrice" className={labelClass}>{s.minPrice}</label>
          <input id="minPrice" name="minPrice" type="number" min={0} inputMode="numeric" defaultValue={minPrice} className={inputClass} />
        </div>
        <div>
          <label htmlFor="maxPrice" className={labelClass}>{s.maxPrice}</label>
          <input id="maxPrice" name="maxPrice" type="number" min={0} inputMode="numeric" defaultValue={maxPrice} className={inputClass} />
        </div>
        <div>
          <label htmlFor="minRating" className={labelClass}>{s.minRating}</label>
          <select id="minRating" name="minRating" defaultValue={minRating ?? ""} className={inputClass}>
            <option value="">{s.anyRating}</option>
            {[3, 4, 5].map((n) => (
              <option key={n} value={n}>{s.ratingOption(n)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sort" className={labelClass}>{s.sort}</label>
          <select id="sort" name="sort" defaultValue={sort} className={inputClass}>
            {Object.entries(s.sortOptions).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="col-span-2 flex gap-2 md:col-span-6">
          <button type="submit" className={btnPrimary}>{s.apply}</button>
          <Link href="/search" className={btnSecondary}>{s.clear}</Link>
        </div>
      </form>

      <div className="mt-8">
        {result.items.length ? (
          <ListingGrid listings={result.items} />
        ) : (
          <div className="py-16 text-center">
            <p className="font-medium">{s.empty}</p>
            <p className="mt-1 text-sm text-muted">{s.emptyHint}</p>
          </div>
        )}
      </div>
      <Pagination page={result.page} pages={result.pages} hrefFor={hrefFor} />
    </div>
  );
}
