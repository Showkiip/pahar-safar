"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { t } from "@/lib/strings";
import { Toaster } from "./admin-actions";
import { Icon } from "./admin-icons";
import type { RealtimeConfig } from "@/lib/realtime";
import { RealtimeListener } from "./realtime-listener";

export type DashboardGroup = keyof typeof t.dashboard.groups;
export type DashboardNavItem = {
  href: string;
  label: string;
  icon: string;
  group: DashboardGroup;
  badge?: number;
  // Only this exact address counts as this section (for overview pages).
  exact?: boolean;
};

const GROUPS: DashboardGroup[] = ["business", "travel", "account"];

// The item whose address is the longest match for the current page.
function activeHref(pathname: string, items: DashboardNavItem[]) {
  let best: string | null = null;
  for (const item of items) {
    const hit = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (hit && (!best || item.href.length > best.length)) best = item.href;
  }
  return best;
}

// The personal and vendor work area: a sidebar on large screens, a drawer on small ones.
// The server decides which sections this person sees; each page still checks access itself.
export function DashboardFrame({
  items,
  user,
  cta,
  topbar,
  footer,
  realtime,
  children,
}: {
  items: DashboardNavItem[];
  user: { name: string; sub: string };
  cta?: { href: string; label: string };
  topbar: ReactNode;
  footer: ReactNode;
  realtime?: { config: RealtimeConfig | null; userId: string };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const d = t.dashboard;
  const active = activeHref(pathname, items);

  // Close the drawer after moving to another page.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center px-5">
        <Link href="/" className="text-xl font-bold tracking-tight text-accent">
          {t.brand}
        </Link>
      </div>

      <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{initials}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.sub}</p>
        </div>
      </div>

      {cta && (
        <div className="px-3 pb-2 pt-1">
          <Link
            href={cta.href}
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-accent-dark"
          >
            <Icon name="plus" className="h-4 w-4" />
            {cta.label}
          </Link>
        </div>
      )}

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label={d.menu}>
        {GROUPS.map((group) => {
          const groupItems = items.filter((item) => item.group === group);
          if (!groupItems.length) return null;
          return (
            <div key={group}>
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{d.groups[group]}</p>
              <ul className="space-y-0.5">
                {groupItems.map((item) => {
                  const on = item.href === active;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={on ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          on ? "bg-accent-soft text-accent-dark" : "text-slate-600 hover:bg-slate-100 hover:text-ink"
                        }`}
                      >
                        <Icon name={item.icon} className={`h-[18px] w-[18px] ${on ? "text-accent" : "text-slate-400"}`} />
                        <span className="flex-1">{item.label}</span>
                        {item.badge ? (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{item.badge > 99 ? "99+" : item.badge}</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">{footer}</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={d.menu}>
          <button type="button" aria-label={d.closeMenu} className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label={d.openMenu}
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link href="/" className="text-lg font-bold text-accent lg:hidden">
            {t.brand}
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">{topbar}</div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        <Toaster />
        {realtime && <RealtimeListener config={realtime.config} userId={realtime.userId} />}
      </div>
    </div>
  );
}
