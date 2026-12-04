import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUpAction } from "@/actions/auth";
import { auth } from "@/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { safeCallback } from "@/lib/format";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.signUpTitle, robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const callbackUrl = safeCallback((await searchParams).callbackUrl);
  if ((await auth())?.user) redirect(callbackUrl);
  const a = t.auth;
  return (
    <AuthShell
      panel={a.panel}
      title={a.signUpTitle}
      footer={
        <>
          {a.haveAccount}{" "}
          <Link className="font-semibold text-accent" href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}>
            {t.nav.signIn}
          </Link>
        </>
      }
    >
      <ActionForm action={signUpAction} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <TextInput name="name" label={a.name} autoComplete="name" maxLength={80} />
        <TextInput name="identifier" label={a.identifier} hint={a.identifierHint} autoComplete="username" />
        <TextInput name="password" type="password" label={a.password} hint={a.passwordHint} autoComplete="new-password" maxLength={72} />
        <SubmitButton variant="dark" className="w-full">{a.signUp}</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
