import type { ReactNode } from "react";
import Link from "next/link";
import { can, type Permission } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { Tabs } from "./tabs";
import { btnDark, chipActive, chipClass, chipIdle, inputClass, pageClass } from "./ui";

export type AdminSection = keyof typeof t.admin.nav;

const HREFS: Record<AdminSection, string> = {
  overview: "/admin",
  analytics: "/admin/analytics",
  kyc: "/admin/kyc",
  vendors: "/admin/vendors",
  listings: "/admin/listings",
  bookings: "/admin/bookings",
  requests: "/admin/requests",
  reviews: "/admin/reviews",
  blog: "/admin/blog",
  users: "/admin/users",
};

// The permission each admin tab needs. Tabs the person cannot open are not shown, and
// each page checks the same permission itself.
const NEEDS: Record<AdminSection, Permission> = {
  overview: "admin.access",
  analytics: "analytics.view",
  kyc: "kyc.review",
  vendors: "vendors.manage",
  listings: "listings.review",
  bookings: "bookings.view",
  requests: "requests.view",
  reviews: "reviews.moderate",
  blog: "blog.manage",
  users: "users.view",
};

export async function AdminShell({ active, children }: { active: AdminSection; children: ReactNode }) {
  const a = t.admin;
  const role = (await getCurrentUser())?.role;
  return (
    <div className="-mb-16 min-h-[70vh] bg-gray-100 pb-12">
      <div className={`${pageClass} py-8`}>
        <h1 className="mb-6 text-3xl font-normal text-gray-600">{a.nav[active]}</h1>
        <Tabs
          tabs={(Object.keys(a.nav) as AdminSection[])
            .filter((key) => can(role, NEEDS[key]))
            .map((key) => ({ href: HREFS[key], label: a.nav[key], active: key === active }))}
        />
        <div className="mt-6">{children}</div>
      </div>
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
    <div className="rounded-lg border border-line bg-white p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
