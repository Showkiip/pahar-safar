import Link from "next/link";
import { t } from "@/lib/strings";
import { btnSecondary } from "./ui";

export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-4 text-sm">
      {page > 1 && (
        <Link className={btnSecondary} rel="prev" href={hrefFor(page - 1)}>
          {t.search.previous}
        </Link>
      )}
      <span className="text-muted">{t.search.page(page, pages)}</span>
      {page < pages && (
        <Link className={btnSecondary} rel="next" href={hrefFor(page + 1)}>
          {t.search.next}
        </Link>
      )}
    </nav>
  );
}
