import { t } from "@/lib/strings";
import { FieldError, TextInput } from "./form";
import { FormGuard } from "./form-guard";
import { PasswordInput } from "./password-input";

// The personal fields shared by the tourist and vendor sign-up forms.
export function SignupFields() {
  const a = t.auth;
  return (
    <>
      <FormGuard />
      <TextInput name="name" label={a.name} autoComplete="name" maxLength={80} mark="required" />
      <TextInput name="email" type="email" label={a.email} hint={a.emailHint} autoComplete="email" maxLength={191} mark="required" />
      <TextInput name="phone" type="tel" inputMode="tel" label={a.phone} hint={a.phoneHint} autoComplete="tel" maxLength={16} mark="optional" />
      <PasswordInput name="password" label={a.password} hint={a.passwordHint} autoComplete="new-password" mark="required" />
      <PasswordInput name="confirmPassword" label={a.confirmPassword} autoComplete="new-password" mark="required" />
      <div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" className="mt-0.5 h-4 w-4 accent-[var(--color-accent)]" />
          <span>{a.terms}</span>
        </label>
        <FieldError name="terms" />
      </div>
    </>
  );
}
