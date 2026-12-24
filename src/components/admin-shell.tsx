import type { ReactNode } from "react";
import Link from "next/link";
import type { Permission } from "@/lib/permissions";
import { t } from "@/lib/strings";
import type { AdminNavGroup } from "./admin-frame";
import { Icon } from "./admin-icons";

export type AdminSection = keyof typeof t.admin.nav;

// Every admin section, in sidebar order, with the permission it needs. Sections the
// person cannot open are not shown, and each page checks the same permission itself.
export const ADMIN_SECTIONS: { key: AdminSection; href: string; needs: Permission; group: AdminNavGroup }[] = [
  { key: "overview", href: "/admin", needs: "admin.access", group: "general" },
  { key: "analytics", href: "/admin/analytics", needs: "analytics.view", group: "general" },
  { key: "kyc", href: "/admin/kyc", needs: "kyc.review", group: "review" },
  { key: "listings", href: "/admin/listings", needs: "listings.review", group: "review" },
  { key: "disputes", href: "/admin/disputes", needs: "disputes.manage", group: "review" },
  { key: "reports", href: "/admin/reports", needs: "reports.manage", group: "review" },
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
  back,
  badge,
  children,
}: {
  active: AdminSection;
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  // A link back to the list, shown above the title on detail pages.
  back?: { href: string; label: string };
  // A status badge beside the title.
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">
          <Icon name="back" className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{title ?? t.admin.nav[active]}</h1>
            {badge}
          </div>
          {description && <div className="mt-1 text-sm text-muted">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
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
