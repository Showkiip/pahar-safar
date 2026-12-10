import Link from "next/link";
import { signOutAction } from "@/actions/auth";
import { auth } from "@/auth";
import { canTransact, kycState } from "@/lib/accounts";
import { prisma } from "@/lib/db";
import { t } from "@/lib/strings";
import { btnPrimary, inputClass, pageClass } from "./ui";

export async function Header() {
  const session = await auth();
  const user = session?.user;
  const [unread, kyc] = user
    ? await Promise.all([
        prisma.notification.count({ where: { userId: user.id, readAt: null } }),
        prisma.kyc.findUnique({ where: { userId: user.id }, select: { status: true } }),
      ])
    : [0, null];
  const needsKyc = Boolean(user && user.role !== "ADMIN" && !canTransact(kycState(kyc)));
  const n = t.nav;
  const linkClass = "text-sm font-medium hover:underline";

  return (
    <header className="border-b border-line bg-white">
      <div className={`${pageClass} flex flex-wrap items-center gap-x-4 gap-y-2 py-3`}>
        <Link href="/" className="text-xl font-bold text-accent">
          {t.brand}
        </Link>
        <form action="/search" role="search" className="order-last flex w-full gap-2 md:order-none md:w-auto md:flex-1">
          <input
            name="q"
            type="search"
            aria-label={n.search}
            placeholder={n.searchPlaceholder}
            className={inputClass}
          />
          <button type="submit" className={btnPrimary}>
            {n.search}
          </button>
        </form>
        <nav className="ml-auto flex items-center gap-4">
          <Link href="/blog" className={`${linkClass} hidden sm:inline`}>
            {n.blog}
          </Link>
          {!user && (
            <>
              <Link href="/become-a-vendor" className={`${linkClass} hidden sm:inline`}>
                {n.becomeVendor}
              </Link>
              <Link href="/login" className={linkClass}>
                {n.signIn}
              </Link>
              <Link href="/signup" className={`${linkClass} text-accent`}>
                {n.join}
              </Link>
            </>
          )}
          {user && (
            <>
              {needsKyc && (
                <Link href="/verification" className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200">
                  {n.verify}
                </Link>
              )}
              <Link href="/notifications" prefetch={false} aria-label={t.notifications.bell(unread)} className="relative">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0" />
                </svg>
                {unread > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              <Link href="/bookings" className={linkClass}>
                {n.myBookings}
              </Link>
              <Link href={user.role === "VENDOR" ? "/vendor/requests" : "/requests"} className={`${linkClass} hidden sm:inline`}>
                {n.tripRequests}
              </Link>
              {user.role === "VENDOR" && (
                <Link href="/vendor" className={linkClass}>
                  {n.dashboard}
                </Link>
              )}
              {user.role === "ADMIN" && (
                <Link href="/admin" className={linkClass}>
                  {n.admin}
                </Link>
              )}
              <form action={signOutAction}>
                <button type="submit" className={linkClass}>
                  {n.signOut}
                </button>
              </form>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
