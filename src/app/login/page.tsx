import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/actions/auth";
import { auth } from "@/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { safeCallback } from "@/lib/format";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.signInTitle, robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const callbackUrl = safeCallback((await searchParams).callbackUrl);
  if ((await auth())?.user) redirect(callbackUrl);
  const a = t.auth;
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
      <ActionForm action={loginAction} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <TextInput name="identifier" label={a.identifier} autoComplete="username" />
        <TextInput name="password" type="password" label={a.password} autoComplete="current-password" />
        <SubmitButton variant="dark" className="w-full">{a.signIn}</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
