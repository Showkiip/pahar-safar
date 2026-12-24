import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccountAction } from "@/actions/auth";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { ActionForm, SubmitButton, TextInput } from "@/components/form";
import { PasswordInput } from "@/components/password-input";
import { btnSecondary } from "@/components/ui";
import { CONFIRM_WORD } from "@/lib/account-deletion";
import { deletionBlockerFor } from "@/lib/account-deletion-service";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.account.deletion.title, robots: { index: false } };

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

// The confirmation step: what goes, what stays, then the password and the typed word.
export default async function DeleteAccountPage() {
  const user = await requireUser("/account/delete");
  const d = t.account.deletion;
  const blocker = await deletionBlockerFor(user.id);

  return (
    <PageBody width="max-w-3xl">
      <PageHeader title={d.title} />
      <div className="space-y-6">
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{d.intro}</p>

        <div className="grid gap-6 sm:grid-cols-2">
          <section className={card}>
            <h2 className="font-semibold">{d.removedTitle}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              {d.removed.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
          <section className={card}>
            <h2 className="font-semibold">{d.keptTitle}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              {d.kept.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
        </div>

        <section className={card}>
          {blocker ? (
            <>
              <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{blocker}</p>
              <Link href="/account/settings" className={`${btnSecondary} mt-4`}>{d.cancel}</Link>
            </>
          ) : (
            <ActionForm action={deleteAccountAction} className="space-y-4">
              <PasswordInput name="password" label={d.password} autoComplete="current-password" />
              <TextInput name="confirm" label={d.confirm(CONFIRM_WORD)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} />
              <div className="flex flex-wrap gap-3">
                <SubmitButton variant="danger">{d.submit}</SubmitButton>
                <Link href="/account/settings" className={btnSecondary}>{d.cancel}</Link>
              </div>
            </ActionForm>
          )}
        </section>
      </div>
    </PageBody>
  );
}
