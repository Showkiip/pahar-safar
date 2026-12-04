import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { upgradeToVendorAction, vendorSignUpAction } from "@/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { getCurrentUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.auth.vendorTitle, description: t.auth.vendorIntro };

export default async function BecomeVendorPage() {
  const user = await getCurrentUser();
  if (user?.role === "VENDOR") redirect("/vendor");
  if (user?.role === "ADMIN") redirect("/admin");
  const a = t.auth;
  return (
    <AuthShell
      panel={a.vendorPanel}
      title={a.vendorTitle}
      intro={user ? a.vendorUpgradeIntro : a.vendorIntro}
      footer={
        user ? undefined : (
          <>
            {a.haveAccount}{" "}
            <Link className="font-semibold text-accent" href="/login?callbackUrl=/become-a-vendor">
              {t.nav.signIn}
            </Link>
          </>
        )
      }
    >
      {user ? (
        <ActionForm action={upgradeToVendorAction} className="space-y-4">
          <TextInput name="displayName" label={a.businessName} maxLength={60} />
          <SubmitButton variant="dark" className="w-full">{a.startVendor}</SubmitButton>
        </ActionForm>
      ) : (
        <ActionForm action={vendorSignUpAction} className="space-y-4">
          <TextInput name="name" label={a.name} autoComplete="name" maxLength={80} />
          <TextInput name="displayName" label={a.businessName} maxLength={60} />
          <TextInput name="identifier" label={a.identifier} hint={a.identifierHint} autoComplete="username" />
          <TextInput name="password" type="password" label={a.password} hint={a.passwordHint} autoComplete="new-password" maxLength={72} />
          <SubmitButton variant="dark" className="w-full">{a.createVendor}</SubmitButton>
        </ActionForm>
      )}
    </AuthShell>
  );
}
