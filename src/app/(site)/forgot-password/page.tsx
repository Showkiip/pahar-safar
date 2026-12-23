import type { Metadata } from "next";
import Link from "next/link";
import { forgotPasswordAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { FormGuard } from "@/components/form-guard";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.forgotTitle, robots: { index: false } };

export default function ForgotPasswordPage() {
  const a = t.auth;
  return (
    <AuthShell
      panel={a.panel}
      title={a.forgotTitle}
      intro={a.forgotIntro}
      footer={<Link className="font-semibold text-accent" href="/login">{a.backToSignIn}</Link>}
    >
      <ActionForm action={forgotPasswordAction} className="space-y-4">
        <FormGuard />
        <TextInput name="email" type="email" label={a.email} autoComplete="email" maxLength={191} />
        <SubmitButton variant="dark" className="w-full">{a.sendLink}</SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
