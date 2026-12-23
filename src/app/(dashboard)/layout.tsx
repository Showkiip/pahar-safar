import type { ReactNode } from "react";
import Link from "next/link";
import { signOutAction } from "@/actions/auth";
import { Icon } from "@/components/admin-icons";
import { DashboardFrame, type DashboardNavItem } from "@/components/dashboard-frame";
import { SiteFrame } from "@/components/site-frame";
import { prisma } from "@/lib/db";
import { nextStep } from "@/lib/accounts";
import { isStaff } from "@/lib/permissions";
import { unreadMessages } from "@/lib/chat";
import { refreshVendor } from "@/lib/metrics";
import { realtimeConfig } from "@/lib/realtime";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";

// Personal pages and the vendor work area share one frame with a sidebar. It only
// decides what to show; every page still checks who may open it.
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  // Signed out: the page itself sends the visitor to sign in.
  if (!user) return <SiteFrame>{children}</SiteFrame>;

  const d = t.dashboard;
  const n = d.nav;
  // A staff member still setting up two-step sign-in is treated as a traveller by
  // every page, but the menu shows their real role so they are not offered trips.
  const role = user.staffRole ?? user.role;
  const staff = isStaff(role);
  const vendor = user.role === "VENDOR" ? user.vendor : null;
  // Cancellations stop counting after 90 days with no event to mark it, so a vendor
  // with a warning has their record recomputed when they open their work area.
  if (vendor && vendor.cancelStanding !== "GOOD") await refreshVendor(vendor.id);

  const [unread, newBookings, unreadChat] = await Promise.all([
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    vendor ? prisma.booking.count({ where: { status: "REQUESTED", listing: { vendorId: vendor.id } } }) : 0,
    unreadMessages(user.id),
  ]);

  const items: DashboardNavItem[] = [
    ...(vendor
      ? ([
          { href: "/vendor", label: n.vendorHome, icon: "overview", group: "business", exact: true },
          { href: "/vendor/listings", label: n.vendorListings, icon: "listings", group: "business" },
          { href: "/vendor/bookings", label: n.vendorBookings, icon: "bookings", group: "business", badge: newBookings },
          { href: "/vendor/requests", label: n.vendorRequests, icon: "requests", group: "business" },
          { href: "/vendor/team", label: n.team, icon: "team", group: "business" },
          { href: "/vendor/analytics", label: n.analytics, icon: "analytics", group: "business" },
        ] satisfies DashboardNavItem[])
      : []),
    { href: "/account", label: n.overview, icon: "home", group: vendor ? "account" : "travel", exact: true },
    ...(staff
      ? []
      : ([
          { href: "/bookings", label: n.bookings, icon: "bookings", group: "travel" },
          ...(vendor ? [] : [{ href: "/requests", label: n.requests, icon: "requests", group: "travel" } satisfies DashboardNavItem]),
        ] satisfies DashboardNavItem[])),
    ...(staff
      ? []
      : [{ href: "/messages", label: n.messages, icon: "chat", group: vendor ? "business" : "travel", badge: unreadChat } satisfies DashboardNavItem]),
    { href: "/notifications", label: n.notifications, icon: "bell", group: "account", badge: unread },
    ...(staff ? [] : [{ href: "/verification", label: n.verification, icon: "shield", group: "account" } satisfies DashboardNavItem]),
    { href: "/account/settings", label: n.settings, icon: "settings", group: "account" },
    ...(staff ? [{ href: "/admin", label: n.admin, icon: "vendors", group: "account" } satisfies DashboardNavItem] : []),
  ];

  const cta = vendor
    ? { href: "/vendor/listings/new", label: t.vendor.createListing }
    : staff
      ? undefined
      : { href: "/requests/new", label: t.account.postRequest };

  const step = staff ? null : nextStep(user);
  const topbar = (
    <>
      {step && (
        <Link
          href={step === "email" ? "/verify-email" : "/verification"}
          className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200"
        >
          {step === "email" ? t.nav.confirmEmail : t.nav.verify}
        </Link>
      )}
      <form action="/search" role="search" className="hidden md:block">
        <label className="relative block">
          <span className="sr-only">{t.nav.search}</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            name="q"
            type="search"
            placeholder={t.nav.searchPlaceholder}
            className="h-9 w-64 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-base lg:text-sm placeholder:text-slate-400 focus:border-accent focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/15 lg:w-80"
          />
        </label>
      </form>
      <Link href="/" className="hidden rounded-md px-2 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink sm:inline-flex">
        {d.browse}
      </Link>
      <Link href="/notifications" prefetch={false} aria-label={t.notifications.bell(unread)} className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100">
        <Icon name="bell" className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </>
  );

  const footer = (
    <form action={signOutAction}>
      <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink">
        <Icon name="logout" className="h-[18px] w-[18px] text-slate-400" />
        {t.nav.signOut}
      </button>
    </form>
  );

  return (
    <DashboardFrame
      items={items}
      user={{ name: user.name, sub: vendor ? vendor.displayName : d.roles[role] }}
      cta={cta}
      topbar={topbar}
      footer={footer}
      realtime={{ config: realtimeConfig(), userId: user.id }}
    >
      {children}
    </DashboardFrame>
  );
}
