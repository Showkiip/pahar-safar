import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton, TextInput, WhenCodeNeeded } from "@/components/form";
import { PasswordInput } from "@/components/password-input";
import { safeCallback } from "@/lib/format";
import { homeFor } from "@/lib/permissions";
import { getCurrentUser, TWO_FACTOR_PATH } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.signInTitle, robots: { index: false } };

type Props = { searchParams: Promise<{ callbackUrl?: string; reset?: string; changed?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const callbackUrl = safeCallback(sp.callbackUrl);
  const user = await getCurrentUser();
  if (user?.twoFactorPending) redirect(TWO_FACTOR_PATH);
  if (user) redirect(callbackUrl === "/" ? homeFor(user.role) : callbackUrl);
  const a = t.auth;
  const notice = sp.reset ? a.resetDone : sp.changed ? a.signedOutChanged : null;
  return (
    <AuthShell
      panel={a.panel}
      title={a.signInTitle}
      footer={
        <>
          {a.noAccount}{" "}
          <Link className="font-semibold text-accent" href={`/signup?callbackUrl=${encodeURIComponent(callbackUrl)}`}>
            {t.nav.join}
          </Link>
        </>
      }
    >
      {notice && <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">{notice}</p>}
      <ActionForm action={loginAction} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <TextInput name="identifier" label={a.identifier} autoComplete="username" maxLength={191} />
        <PasswordInput name="password" label={a.password} autoComplete="current-password" />
        <WhenCodeNeeded>
          <TextInput
            name="code"
            label={t.twoFactor.loginCodeLabel}
            hint={t.twoFactor.loginCodeHint}
            autoComplete="one-time-code"
            inputMode="text"
            maxLength={20}
            autoFocus
          />
        </WhenCodeNeeded>
        <p className="-mt-2 text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-accent hover:underline">{a.forgot}</Link>
        </p>
        <SubmitButton variant="dark" className="w-full">{a.signIn}</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
