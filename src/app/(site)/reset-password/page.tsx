import type { Metadata } from "next";
import Link from "next/link";
import { resetPasswordAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/form";
import { PasswordInput } from "@/components/password-input";
import { btnDark } from "@/components/ui";
import { t } from "@/lib/strings";
import { peekToken } from "@/lib/tokens";

// The token stays out of logs and other sites: no referrer is sent from this page.
export const metadata: Metadata = { title: t.auth.resetTitle, robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = String((await searchParams).token ?? "");
  const valid = Boolean(await peekToken(token, "RESET_PASSWORD"));
  const a = t.auth;
  return (
    <AuthShell
      panel={a.panel}
      title={a.resetTitle}
      intro={valid ? a.resetIntro : undefined}
      footer={<Link className="font-semibold text-accent" href="/login">{a.backToSignIn}</Link>}
    >
      {valid ? (
        <ActionForm action={resetPasswordAction.bind(null, token)} className="space-y-4">
          <PasswordInput name="password" label={a.newPassword} hint={a.passwordHint} autoComplete="new-password" />
          <PasswordInput name="confirmPassword" label={a.confirmPassword} autoComplete="new-password" />
          <SubmitButton variant="dark" className="w-full">{a.savePassword}</SubmitButton>
        </ActionForm>
      ) : (
        <div className="space-y-4">
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger">{a.resetInvalid}</p>
          <Link href="/forgot-password" className={`${btnDark} w-full`}>{a.requestNew}</Link>
        </div>
      )}
    </AuthShell>
  );
}
