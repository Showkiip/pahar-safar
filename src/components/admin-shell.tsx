import type { ReactNode } from "react";
import Link from "next/link";
import type { Permission } from "@/lib/permissions";
import { t } from "@/lib/strings";
import type { AdminNavGroup } from "./admin-frame";
import { btnDark, chipActive, chipClass, chipIdle, inputClass } from "./ui";

export type AdminSection = keyof typeof t.admin.nav;

// Every admin section, in sidebar order, with the permission it needs. Sections the
// person cannot open are not shown, and each page checks the same permission itself.
export const ADMIN_SECTIONS: { key: AdminSection; href: string; needs: Permission; group: AdminNavGroup }[] = [
  { key: "overview", href: "/admin", needs: "admin.access", group: "general" },
  { key: "analytics", href: "/admin/analytics", needs: "analytics.view", group: "general" },
  { key: "kyc", href: "/admin/kyc", needs: "kyc.review", group: "review" },
  { key: "listings", href: "/admin/listings", needs: "listings.review", group: "review" },
  { key: "reviews", href: "/admin/reviews", needs: "reviews.moderate", group: "review" },
  { key: "vendors", href: "/admin/vendors", needs: "vendors.manage", group: "marketplace" },
  { key: "bookings", href: "/admin/bookings", needs: "bookings.view", group: "marketplace" },
  { key: "requests", href: "/admin/requests", needs: "requests.view", group: "marketplace" },
  { key: "blog", href: "/admin/blog", needs: "blog.manage", group: "manage" },
  { key: "users", href: "/admin/users", needs: "users.view", group: "manage" },
];

// The heading of an admin page. The sidebar and top bar come from app/admin/layout.tsx.
export function AdminShell({
  active,
  title,
  description,
  actions,
  children,
}: {
  active: AdminSection;
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title ?? t.admin.nav[active]}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function FilterChips({
  base,
  current,
  options,
  q,
}: {
  base: string;
  current: string;
  options: { value: string; label: string; count?: number }[];
  q?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {options.map((o) => {
        const params = new URLSearchParams({ status: o.value });
        if (q) params.set("q", q);
        return (
          <Link key={o.value} href={`${base}?${params}`} className={`${chipClass} ${o.value === current ? chipActive : chipIdle}`}>
            {o.label}
            {o.count !== undefined && ` (${o.count})`}
          </Link>
        );
      })}
    </div>
  );
}

export function AdminSearch({ base, status, q }: { base: string; status?: string; q?: string }) {
  return (
    <form action={base} className="mb-4 flex gap-2">
      {status && <input type="hidden" name="status" value={status} />}
      <input name="q" defaultValue={q} aria-label={t.admin.search} placeholder={t.admin.searchPlaceholder} maxLength={80} className={inputClass} />
      <button type="submit" className={`${btnDark} py-2`}>{t.admin.search}</button>
    </form>
  );
}

export function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
