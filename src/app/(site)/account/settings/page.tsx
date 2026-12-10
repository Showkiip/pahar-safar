import type { Metadata } from "next";
import { changePasswordAction, signOutEverywhereAction, updateProfileAction } from "@/actions/auth";
import { savePreferences } from "@/actions/notifications";
import { AccountNav } from "@/components/account-nav";
import { ActionButton, ActionForm, SubmitButton, TextInput } from "@/components/form";
import { PasswordInput } from "@/components/password-input";
import { pageClass } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { t } from "@/lib/strings";

export const metadata: Metadata = { title: t.account.settings.title, robots: { index: false } };

const card = "rounded-xl border border-line bg-white p-5 sm:p-6";

function when(date: Date) {
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" });
}

export default async function SettingsPage() {
  const user = await requireUser("/account/settings");
  const s = t.account.settings;
  const a = t.auth;

  return (
    <div className="-mb-16 min-h-[70vh] bg-gray-50 pb-12">
      <div className={`${pageClass} max-w-5xl py-6`}>
        <h1 className="mb-5 text-2xl font-bold">{s.title}</h1>
        <AccountNav active="settings" role={user.role} />

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="mb-4 font-semibold">{s.profile}</h2>
            <ActionForm action={updateProfileAction} className="space-y-4">
              <TextInput name="name" label={a.name} defaultValue={user.name} autoComplete="name" maxLength={80} mark="required" />
              <div>
                <p className="text-sm font-semibold">{s.emailLabel}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  {user.email ?? "-"}
                  {user.email && (
                    <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${user.emailVerifiedAt ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}>
                      {user.emailVerifiedAt ? s.emailVerified : s.emailNotVerified}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted">{s.emailFixed}</p>
              </div>
              <TextInput
                name="phone"
                type="tel"
                inputMode="tel"
                label={a.phone}
                hint={a.phoneHint}
                defaultValue={user.phone?.replace(/^\+92/, "0") ?? ""}
                autoComplete="tel"
                maxLength={16}
                mark="optional"
              />
              <SubmitButton>{s.saveProfile}</SubmitButton>
            </ActionForm>
          </section>

          <section className={card}>
            <h2 className="font-semibold">{s.passwordTitle}</h2>
            <p className="mb-4 mt-1 text-sm text-muted">{s.passwordIntro}</p>
            <ActionForm action={changePasswordAction} className="space-y-4">
              <PasswordInput name="currentPassword" label={s.currentPassword} autoComplete="current-password" />
              <PasswordInput name="password" label={a.newPassword} hint={a.passwordHint} autoComplete="new-password" />
              <PasswordInput name="confirmPassword" label={a.confirmPassword} autoComplete="new-password" />
              <SubmitButton variant="dark">{s.changePassword}</SubmitButton>
            </ActionForm>
          </section>

          <section className={card}>
            <h2 className="font-semibold">{s.notifyTitle}</h2>
            <ActionForm action={savePreferences} className="mt-3 space-y-3">
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="notifyExternal" defaultChecked={user.notifyExternal} className="mt-0.5 h-4 w-4" />
                <span>
                  {t.notifications.preference}
                  <span className="block text-xs text-muted">{t.notifications.preferenceHint}</span>
                </span>
              </label>
              <SubmitButton variant="secondary">{t.notifications.save}</SubmitButton>
            </ActionForm>
          </section>

          <section className={card}>
            <h2 className="font-semibold">{s.sessionsTitle}</h2>
            <p className="mb-1 mt-1 text-sm text-muted">{s.sessionsIntro}</p>
            {user.lastLoginAt && <p className="mb-3 text-xs text-muted">{s.lastLogin(when(user.lastLoginAt))}</p>}
            <ActionButton action={signOutEverywhereAction}>{s.signOutEverywhere}</ActionButton>
          </section>
        </div>
      </div>
    </div>
  );
}
