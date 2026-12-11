import Link from "next/link";
import { prisma } from "@/lib/db";
import { DEFAULT_REGION_PATH } from "@/lib/seo";
import { getActiveCategories } from "@/lib/queries";
import { t } from "@/lib/strings";
import { pageClass } from "./ui";

export async function Footer() {
  const [categories, cities] = await Promise.all([
    getActiveCategories(),
    prisma.location.findMany({ where: { type: "CITY" }, orderBy: { name: "asc" }, select: { name: true, path: true } }),
  ]);

  return (
    <footer className="border-t border-line">
      <div className={`${pageClass} py-8`}>
        <h2 className="text-sm font-semibold">{t.footer.explore}</h2>
        <ul className="mt-3 grid grid-cols-2 gap-x-4 text-sm text-muted sm:grid-cols-4">
          {cities.flatMap((city) =>
            categories.map((category) => (
              <li key={`${city.path}/${category.slug}`}>
                <Link className="inline-flex min-h-10 items-center hover:underline" href={`/${city.path}/${category.slug}`}>
                  {t.seo.categoryIn(t.categories[category.key].plural, city.name)}
                </Link>
              </li>
            )),
          )}
        </ul>
        <div className="mt-6 flex flex-wrap justify-between gap-2 text-sm text-muted">
          <span>
            <Link href={`/${DEFAULT_REGION_PATH}`} className="font-semibold text-ink hover:underline">
              {t.brand}
            </Link>{" "}
            {t.footer.tagline}
          </span>
          <span className="flex gap-5">
            <Link href="/blog" className="inline-flex min-h-10 items-center hover:underline">
              {t.nav.blog}
            </Link>
            <Link href="/become-a-vendor" className="inline-flex min-h-10 items-center hover:underline">
              {t.nav.becomeVendor}
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
