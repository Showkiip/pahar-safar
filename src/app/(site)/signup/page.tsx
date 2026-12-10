import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUpAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton } from "@/components/form";
import { SignupFields } from "@/components/signup-fields";
import { safeCallback } from "@/lib/format";
import { homeFor } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.signUpTitle, robots: { index: false } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const callbackUrl = safeCallback((await searchParams).callbackUrl);
  const user = await getCurrentUser();
  if (user) redirect(callbackUrl === "/" ? homeFor(user.role) : callbackUrl);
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
          <br />
          <Link className="mt-2 inline-block font-semibold text-accent" href="/become-a-vendor">
            {t.nav.becomeVendor}
          </Link>
        </>
      }
    >
      <ActionForm action={signUpAction} className="space-y-4">
        <input type="hidden" name="callbackUrl" value={callbackUrl === "/" ? "/account" : callbackUrl} />
        <SignupFields />
        <SubmitButton variant="dark" className="w-full">{a.signUp}</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
