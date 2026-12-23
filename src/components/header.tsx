import Link from "next/link";
import { signOutAction } from "@/actions/auth";
import { nextStep } from "@/lib/accounts";
import { homeFor, isStaff } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { t } from "@/lib/strings";
import { btnPrimary, inputClass, pageClass } from "./ui";

export async function Header() {
  // The same check pages use, so a session ended by a password change shows as signed out.
  const user = await getCurrentUser();
  const unread = user ? await prisma.notification.count({ where: { userId: user.id, readAt: null } }) : 0;
  const step = user && !isStaff(user.role) ? nextStep(user) : null;
  const n = t.nav;
  // min-h-10 keeps each link an easy tap on phones (about 40px tall).
  const linkClass = "inline-flex min-h-10 items-center text-sm font-medium hover:underline";

  return (
    <header className="border-b border-line bg-white">
      <div className={`${pageClass} flex flex-wrap items-center gap-x-4 gap-y-2 py-3`}>
        <Link href="/" className="inline-flex min-h-10 items-center text-xl font-bold text-accent">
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
        <nav className="ml-auto flex items-center gap-3 sm:gap-4">
          <Link href="/blog" className={`${linkClass} hidden sm:inline-flex`}>
            {n.blog}
          </Link>
          {!user && (
            <>
              <Link href="/become-a-vendor" className={`${linkClass} hidden sm:inline-flex`}>
                {n.becomeVendor}
              </Link>
              <Link href="/login" className={linkClass}>
                {n.signIn}
              </Link>
              <Link href="/signup" className="inline-flex min-h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
                {n.join}
              </Link>
            </>
          )}
          {user && (
            <>
              {step && (
                <Link
                  href={step === "email" ? "/verify-email" : "/verification"}
                  className="inline-flex min-h-8 items-center rounded-full bg-amber-100 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                >
                  {step === "email" ? n.confirmEmail : n.verify}
                </Link>
              )}
              <Link href="/notifications" prefetch={false} aria-label={t.notifications.bell(unread)} className="relative -m-2 inline-flex p-2">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0" />
                </svg>
                {unread > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-semibold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              {!isStaff(user.role) && (
                <Link href={user.role === "VENDOR" ? "/vendor/requests" : "/requests"} className={`${linkClass} hidden sm:inline-flex`}>
                  {n.tripRequests}
                </Link>
              )}
              <Link href={homeFor(user.role)} className={linkClass}>
                {isStaff(user.role) ? n.admin : user.role === "VENDOR" ? n.dashboard : n.myAccount}
              </Link>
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
