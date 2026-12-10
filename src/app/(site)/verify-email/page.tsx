import type { Metadata } from "next";
import Link from "next/link";
import { confirmEmailAction, resendVerificationAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionButton } from "@/components/form";
import { btnDark } from "@/components/ui";
import { safeCallback } from "@/lib/format";
import { homeFor } from "@/lib/permissions";
import { absoluteUrl } from "@/lib/seo";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";
import { peekToken } from "@/lib/tokens";

export const metadata: Metadata = { title: t.auth.verifyTitle, robots: { index: false }, referrer: "no-referrer" };

type Props = { searchParams: Promise<{ token?: string; done?: string; sent?: string; next?: string; dev?: string }> };

// Opening the link shows a button instead of confirming straight away, because mail
// scanners open links too and a page view should not change anything.
export default async function VerifyEmailPage({ searchParams }: Props) {
  const sp = await searchParams;
  const a = t.auth;
  const user = await getCurrentUser();
  const next = safeCallback(sp.next, user ? homeFor(user.role) : "/login");
  const continueLink = <Link href={user ? next : "/login"} className={`${btnDark} w-full`}>{user ? a.goToAccount : t.nav.signIn}</Link>;

  if (sp.done || user?.emailVerifiedAt) {
    return (
      <AuthShell panel={a.panel} title={a.verifyTitle}>
        <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">{a.verifyDone}</p>
        {continueLink}
      </AuthShell>
    );
  }

  if (sp.token) {
    const valid = Boolean(await peekToken(sp.token, "VERIFY_EMAIL"));
    return (
      <AuthShell panel={a.panel} title={a.verifyTitle}>
        {valid ? (
          <ActionButton action={confirmEmailAction.bind(null, sp.token)} variant="primary">{a.verifyTitle}</ActionButton>
        ) : (
          <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-danger">{a.verifyInvalid}</p>
        )}
        {!valid && user && <ActionButton action={resendVerificationAction}>{a.resend}</ActionButton>}
        {!valid && !user && continueLink}
      </AuthShell>
    );
  }

  if (!user?.email) {
    return <AuthShell panel={a.panel} title={a.verifyTitle}>{continueLink}</AuthShell>;
  }

  // Only in development, when no mail server is set up: the link the email would carry.
  const devLink = process.env.NODE_ENV !== "production" && sp.dev?.startsWith(absoluteUrl("/verify-email?token=")) ? sp.dev : null;
  return (
    <AuthShell panel={a.panel} title={a.verifyTitle} intro={a.verifySentTo(user.email)}>
      {devLink && (
        <p className="mb-4 break-all rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {a.devLink} <a href={devLink} className="font-semibold underline">{devLink}</a>
        </p>
      )}
      <div className="space-y-3">
        <ActionButton action={resendVerificationAction}>{a.resend}</ActionButton>
        <Link href={next} className="block text-sm font-semibold text-accent hover:underline">{a.goToAccount} →</Link>
      </div>
    </AuthShell>
  );
}
