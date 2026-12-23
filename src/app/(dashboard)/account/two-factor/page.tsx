import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { confirmTwoFactorAction, newBackupCodesAction } from "@/actions/two-factor";
import { PageBody, PageHeader } from "@/components/dashboard-ui";
import { ActionForm, SubmitButton, TextInput, WhenCodes } from "@/components/form";
import { isStaff } from "@/lib/permissions";
import { requireUser, TWO_FACTOR_PATH } from "@/lib/session";
import { t } from "@/lib/strings";
import { backupCodesLeft, setupDetails } from "@/lib/two-factor-service";

export const metadata: Metadata = { title: t.twoFactor.title, robots: { index: false } };

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

function CodeField() {
  const c = t.twoFactor;
  return <TextInput name="code" label={c.codeLabel} autoComplete="one-time-code" inputMode="numeric" maxLength={20} mark="required" />;
}

// Staff set up two-step sign-in here; the admin area sends them here until they do.
export default async function TwoFactorPage() {
  const user = await requireUser(TWO_FACTOR_PATH);
  const role = user.staffRole ?? user.role;
  if (!isStaff(role)) notFound();
  const c = t.twoFactor;
  // Signed in again with the right session, it goes on to set up, or to the status below.
  const setup = await setupDetails(user);
  const signInAgain = (
    <a href="/login" className="inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
      {c.signInAgain}
    </a>
  );

  return (
    <PageBody width="max-w-2xl">
      <div>
        <PageHeader title={c.title} description={c.intro} />

        {setup ? (
          <section className={card}>
            <p className="mb-5 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">{c.requiredNotice}</p>
            <ActionForm action={confirmTwoFactorAction} className="space-y-5">
              <WhenCodes after={<><p className="text-sm text-slate-600">{c.doneNote}</p>{signInAgain}</>}>
                <p className="text-sm">{c.step1}</p>
                <div>
                  <p className="text-sm">{c.step2}</p>
                  <img src={setup.qrDataUrl} alt="" width={220} height={220} className="mt-3 rounded-lg border border-slate-200" />
                  <p className="mt-3 text-sm text-slate-600">{c.keyLabel}</p>
                  <p className="mt-1 select-all break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-sm tracking-wider text-slate-900">{setup.keyText}</p>
                </div>
                <div>
                  <p className="mb-2 text-sm">{c.step3}</p>
                  <CodeField />
                </div>
                <SubmitButton variant="dark" className="w-full">{c.confirm}</SubmitButton>
              </WhenCodes>
            </ActionForm>
          </section>
        ) : user.twoFactorPending ? (
          <section className={card}>
            <p className="text-sm">{c.signInWithCode}</p>
            <form action={signOutAction} className="mt-4">
              <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">{c.signOut}</button>
            </form>
          </section>
        ) : (
          <div className="space-y-6">
            <section className={card}>
              <h2 className="font-semibold">{c.onTitle}</h2>
              <p className="mt-1 text-sm text-slate-600">{c.onBody(await backupCodesLeft(user.id))}</p>
            </section>
            <section className={card}>
              <h2 className="font-semibold">{c.newCodesTitle}</h2>
              <p className="mb-4 mt-1 text-sm text-slate-600">{c.newCodesHint}</p>
              <ActionForm action={newBackupCodesAction} className="space-y-4">
                <WhenCodes>
                  <CodeField />
                  <SubmitButton variant="secondary">{c.newCodes}</SubmitButton>
                </WhenCodes>
              </ActionForm>
            </section>
          </div>
        )}
      </div>
    </PageBody>
  );
}
