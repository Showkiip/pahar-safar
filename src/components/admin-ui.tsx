import type { ReactNode } from "react";
import Link from "next/link";
import { t } from "@/lib/strings";
import { Icon, iconButtonClass } from "./admin-icons";

// Building blocks for admin tables and detail pages. Server components only: actions
// that need the browser live in admin-actions.tsx.

export const panelClass = "rounded-xl border border-slate-200 bg-white shadow-sm";

export function Panel({
  title,
  description,
  actions,
  children,
  className = "",
  flush = false,
}: {
  title?: ReactNode;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  // No padding, for a table or list that runs to the edges.
  flush?: boolean;
}) {
  return (
    <section className={`${panelClass} ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            {title && <h2 className="text-sm font-semibold text-slate-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export type Tone = "gray" | "green" | "amber" | "red" | "blue" | "violet";

const TONES: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-700 ring-slate-500/20",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/20",
};

const DOTS: Record<Tone, string> = {
  gray: "bg-slate-400",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  blue: "bg-sky-500",
  violet: "bg-violet-500",
};

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOTS[tone]}`} aria-hidden="true" />
      {children}
    </span>
  );
}

// Status colours, so the same state looks the same on every page.
export const TONE = {
  verification: { UNSUBMITTED: "gray", PENDING: "amber", APPROVED: "green", REJECTED: "red" },
  listing: { DRAFT: "gray", PENDING: "amber", LIVE: "green", CUSTOM: "gray" },
  booking: { REQUESTED: "amber", CONFIRMED: "blue", COMPLETED: "green", CANCELLED: "red", DISPUTED: "violet" },
  request: { OPEN: "blue", EXPIRED: "gray", BOOKED: "green", CLOSED: "gray" },
  offer: { ACTIVE: "blue", ACCEPTED: "green", DECLINED: "gray", WITHDRAWN: "gray" },
  role: { TOURIST: "gray", VENDOR: "blue", MODERATOR: "violet", ADMIN: "violet" },
} as const satisfies Record<string, Record<string, Tone>>;

export function Avatar({ name, size = "h-9 w-9 text-xs" }: { name: string; size?: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span aria-hidden="true" className={`flex flex-none items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600 ${size}`}>
      {initials || "?"}
    </span>
  );
}

// A name with a second line, optionally linking to the person's admin page.
export function Person({ name, sub, href, avatar = true }: { name: string; sub?: ReactNode; href?: string; avatar?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {avatar && <Avatar name={name} />}
      <div className="min-w-0">
        {href ? (
          <Link href={href} className="block truncate font-medium text-slate-900 hover:text-accent hover:underline">
            {name}
          </Link>
        ) : (
          <p className="truncate font-medium text-slate-900">{name}</p>
        )}
        {sub && <div className="truncate text-xs text-slate-500">{sub}</div>}
      </div>
    </div>
  );
}

export type TabOption = { value: string; label: string; count?: number };

// Status tabs and a search box above a table. Both are plain links and a GET form,
// so filters live in the address and work without JavaScript.
export function TableToolbar({
  base,
  tabs,
  current,
  q,
  search = true,
  placeholder,
}: {
  base: string;
  tabs?: TabOption[];
  current?: string;
  q?: string;
  search?: boolean;
  placeholder?: string;
}) {
  const ui = t.admin.ui;
  return (
    <div className="border-b border-slate-200">
      {tabs && (
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 pt-3" aria-label={t.admin.users.status}>
          {tabs.map((tab) => {
            const params = new URLSearchParams({ status: tab.value });
            if (q) params.set("q", q);
            const active = tab.value === current;
            return (
              <Link
                key={tab.value}
                href={`${base}?${params}`}
                aria-current={active ? "page" : undefined}
                className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 pt-1 text-sm font-medium transition-colors ${
                  active ? "border-accent text-slate-900" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-accent/10 text-accent" : "bg-slate-100 text-slate-600"}`}>
                    {tab.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      )}
      {search && (
        <form action={base} role="search" className="flex items-center gap-3 px-4 py-3">
          {current && <input type="hidden" name="status" value={current} />}
          <div className="relative w-full sm:w-80">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              aria-label={t.admin.search}
              placeholder={placeholder ?? t.admin.searchPlaceholder}
              maxLength={80}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-ink lg:text-sm placeholder:text-slate-400 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          {q && (
            <Link href={current ? `${base}?status=${encodeURIComponent(current)}` : base} className="whitespace-nowrap text-sm font-medium text-slate-500 hover:text-slate-900">
              {ui.clearSearch}
            </Link>
          )}
        </form>
      )}
    </div>
  );
}

export function TablePager({
  page,
  pageSize,
  total,
  hrefFor,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  const ui = t.admin.ui;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  const button = "inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700";
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm">
      <p className="text-slate-500">{ui.showing(from, to, total)}</p>
      {pages > 1 && (
        <nav className="flex gap-2" aria-label={t.search.page(page, pages)}>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} rel="prev" className={`${button} hover:bg-slate-50`}>
              {ui.previous}
            </Link>
          ) : (
            <span className={`${button} opacity-40`}>{ui.previous}</span>
          )}
          {page < pages ? (
            <Link href={hrefFor(page + 1)} rel="next" className={`${button} hover:bg-slate-50`}>
              {ui.next}
            </Link>
          ) : (
            <span className={`${button} opacity-40`}>{ui.next}</span>
          )}
        </nav>
      )}
    </div>
  );
}

// A table in a card. Pass the header cells, rows, and the toolbar and pager around it.
export function DataTable({
  toolbar,
  head,
  children,
  empty,
  footer,
  minWidth = "min-w-[760px]",
}: {
  toolbar?: ReactNode;
  head: ReactNode;
  children: ReactNode;
  empty: boolean;
  footer?: ReactNode;
  minWidth?: string;
}) {
  const ui = t.admin.ui;
  return (
    <div className={`${panelClass} overflow-hidden`}>
      {toolbar}
      <div className="overflow-x-auto">
        <table className={`w-full ${minWidth} text-left text-sm`}>
          <thead className="bg-slate-50/80">
            <tr>{head}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {empty ? (
              <tr>
                <td colSpan={20} className="px-4 py-16 text-center">
                  <Icon name="search" className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 font-medium text-slate-900">{ui.noResults}</p>
                  <p className="mt-1 text-sm text-slate-500">{ui.noResultsHint}</p>
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

export function Th({ children, className = "", align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" }) {
  return (
    <th scope="col" className={`whitespace-nowrap border-b border-slate-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${align === "right" ? "text-right" : ""} ${className}`}>
      {children}
    </th>
  );
}

export function Td({ children, className = "", align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" }) {
  return <td className={`px-4 py-3 align-middle text-slate-700 ${align === "right" ? "text-right" : ""} ${className}`}>{children}</td>;
}

export function Tr({ children }: { children: ReactNode }) {
  return <tr className="transition-colors hover:bg-slate-50/80">{children}</tr>;
}

export function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-0.5">{children}</div>;
}

export function IconLink({ href, icon, label, external }: { href: string; icon: string; label: string; external?: boolean }) {
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className={iconButtonClass("neutral")}
      {...(external ? { target: "_blank", rel: "noopener" } : {})}
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </Link>
  );
}

// Label and value pairs for detail pages.
// `stacked` puts each label above its value, for narrow side panels where a 160px label
// column would squeeze dates and phone numbers onto several lines.
export function DefList({ items, stacked }: { items: [string, ReactNode][]; stacked?: boolean }) {
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {items.map(([label, value]) => (
        <div
          key={label}
          className={`grid py-2.5 first:pt-0 last:pb-0 ${stacked ? "gap-0.5" : "gap-1 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-4"}`}
        >
          <dt className="text-slate-500">{label}</dt>
          <dd className="min-w-0 break-words font-medium text-slate-900">{value ?? t.admin.ui.none}</dd>
        </div>
      ))}
    </dl>
  );
}

// A note in a coloured box, for reasons and warnings on detail pages.
export function Callout({ tone = "amber", title, children }: { tone?: "amber" | "red" | "blue"; title?: string; children: ReactNode }) {
  const tones = {
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-red-200 bg-red-50 text-red-800",
    blue: "border-sky-200 bg-sky-50 text-sky-900",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? "mt-0.5" : ""}>{children}</div>
    </div>
  );
}

// Reads the page number and search text the same way on every list.
export function listParams(sp: { q?: string; page?: string }) {
  return {
    q: (sp.q ?? "").trim().slice(0, 80),
    page: Math.min(Math.max(1, Number(sp.page) || 1), 10_000),
  };
}

// A short booking reference that staff can read out on the phone.
export function bookingRef(id: string) {
  return id.slice(-8).toUpperCase();
}
