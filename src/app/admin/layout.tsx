import type { ReactNode } from "react";
import Link from "next/link";
import { signOutAction } from "@/actions/auth";
import { AdminFrame, type AdminNavItem } from "@/components/admin-frame";
import { ADMIN_SECTIONS } from "@/components/admin-shell";
import { prisma } from "@/lib/db";
import { can, isStaff } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { getCurrentUser, TWO_FACTOR_PATH } from "@/lib/session";
import { t } from "@/lib/strings";

// The admin console frame. It only decides what to show; every admin page and action
// still checks its own permission, so a layout is never the thing that keeps people out.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  // Staff who have not finished two-step sign-in set it up first.
  if (user?.twoFactorPending) redirect(TWO_FACTOR_PATH);
  // Signed-out and non-staff visitors get no console; the page itself redirects or 404s.
  if (!user || !isStaff(user.role)) return children;

  const a = t.admin;
  const [pendingKyc, pendingListings, openDisputes, openReports, unread] = await Promise.all([
    can(user.role, "kyc.review") ? prisma.kyc.count({ where: { status: "PENDING" } }) : 0,
    can(user.role, "listings.review") ? prisma.listing.count({ where: { status: "PENDING" } }) : 0,
    can(user.role, "disputes.manage") ? prisma.dispute.count({ where: { outcome: null } }) : 0,
    can(user.role, "reports.manage") ? prisma.report.count({ where: { resolvedAt: null } }) : 0,
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  const badges: Partial<Record<string, number>> = { kyc: pendingKyc, listings: pendingListings, disputes: openDisputes, reports: openReports };

  const items: AdminNavItem[] = ADMIN_SECTIONS.filter((section) => can(user.role, section.needs)).map((section) => ({
    key: section.key,
    href: section.href,
    group: section.group,
    label: a.nav[section.key],
    badge: badges[section.key],
  }));

  const topbar = (
    <>
      <Link href="/" className="hidden text-sm font-medium text-slate-600 hover:text-ink sm:inline">
        {a.sidebar.viewSite}
      </Link>
      <Link href="/notifications" prefetch={false} aria-label={t.notifications.bell(unread)} className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </>
  );

  const footer = (
    <div className="flex items-center justify-between text-xs">
      <Link href="/" className="text-slate-400 hover:text-white">{a.sidebar.viewSite}</Link>
      <form action={signOutAction}>
        <button type="submit" className="text-slate-400 hover:text-white">{t.nav.signOut}</button>
      </form>
    </div>
  );

  return (
    <AdminFrame items={items} user={{ name: user.name, role: a.roles[user.role] }} topbar={topbar} footer={footer}>
      {children}
    </AdminFrame>
  );
}
