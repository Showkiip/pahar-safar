"use client";

import { createContext, startTransition, useActionState, useContext, useState, type FormEvent, type ReactNode } from "react";
import type { FormAction, FormState } from "@/lib/form";
import { t } from "@/lib/strings";
import { btnDanger, btnDark, btnPrimary, btnSecondary, inputClass } from "./ui";

export type FieldMark = "required" | "optional";

export function Mark({ mark }: { mark?: FieldMark }) {
  if (mark === "required") return <span className="text-danger"> *</span>;
  if (mark === "optional") return <span className="font-normal text-muted"> {t.wizard.optional}</span>;
  return null;
}

const FormContext = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });
const RowContext = createContext(false);

export function useFormErrors() {
  return useContext(FormContext).state.fieldErrors ?? {};
}

// Submits through onSubmit rather than the form `action` prop, because React
// resets uncontrolled fields after an action and would wipe input on a validation error.
export function ActionForm({
  action,
  children,
  className,
  id,
}: {
  action: FormAction;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const [submitted, dispatch, pending] = useActionState(action, {});

  // An error disappears as soon as its field is edited, until the next submit.
  const [edited, setEdited] = useState<{ result: FormState; names: Set<string> }>({ result: submitted, names: new Set() });
  if (edited.result !== submitted) setEdited({ result: submitted, names: new Set() });

  const remaining = Object.fromEntries(
    Object.entries(submitted.fieldErrors ?? {}).filter(([name]) => !edited.names.has(name)),
  );
  const hadFieldErrors = Object.keys(submitted.fieldErrors ?? {}).length > 0;
  const state: FormState = {
    fieldErrors: remaining,
    error: hadFieldErrors && !Object.keys(remaining).length ? undefined : submitted.error,
    notice: submitted.notice,
    devLink: submitted.devLink,
    needCode: submitted.needCode,
    codes: submitted.codes,
  };

  function onEdit(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement;
    const name = target.dataset.field ?? target.name;
    if (name) setEdited({ result: submitted, names: new Set(edited.names).add(name) });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(data));
  }

  return (
    <FormContext value={{ state, pending }}>
      <form id={id} onSubmit={onSubmit} onChange={onEdit} className={className} noValidate>
        {state.error && (
          <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {state.error}
          </p>
        )}
        {state.notice && (
          <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
            {state.notice}
          </p>
        )}
        {state.devLink && (
          <p className="mb-3 break-all rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {t.auth.devLink}{" "}
            <a href={state.devLink} className="font-semibold underline">
              {state.devLink}
            </a>
          </p>
        )}
        {children}
      </form>
    </FormContext>
  );
}

// Shown only once the server says the next step is needed, such as the authenticator
// code after a staff password.
export function WhenCodeNeeded({ children }: { children: ReactNode }) {
  const { state } = useContext(FormContext);
  return state.needCode ? <>{children}</> : null;
}

// The backup codes a two-step step returned, if any, shown in place of the form's fields,
// with `after` below them (such as "Sign in again").
export function WhenCodes({ children, after }: { children: ReactNode; after?: ReactNode }) {
  const { state } = useContext(FormContext);
  if (!state.codes?.length) return <>{children}</>;
  const c = t.twoFactor;
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">{c.codesTitle}</p>
        <p className="mt-1">{c.codesHint}</p>
      </div>
      <ol className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-white p-4 font-mono text-sm tracking-wider text-slate-900">
        {state.codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      {after}
    </div>
  );
}

export function FieldError({ name }: { name: string }) {
  const { state } = useContext(FormContext);
  const message = state.fieldErrors?.[name];
  return message ? <p className="mt-1 text-sm text-danger">{message}</p> : null;
}

// Fields inside render with the label and help on the left and the input on the
// right, but only when the form itself is wide enough (a container query, so the
// sidebar and tips panel are taken into account). Narrower, the label sits on top
// and the input gets the full width.
export function RowLayout({ children }: { children: ReactNode }) {
  return (
    <RowContext value={true}>
      <div className="@container space-y-9">{children}</div>
    </RowContext>
  );
}

export function RowFrame({
  label,
  hint,
  name,
  mark,
  children,
}: {
  label: string;
  hint?: string;
  name?: string;
  mark?: FieldMark;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3 @3xl:grid-cols-[220px_minmax(0,1fr)] @3xl:gap-10">
      <div>
        <label htmlFor={name} className="block text-base font-semibold">
          {label}
          <Mark mark={mark} />
        </label>
        {hint && <p className="mt-1 text-sm leading-6 text-muted">{hint}</p>}
      </div>
      <div>{children}</div>
    </div>
  );
}

export function Field({
  name,
  label,
  hint,
  mark,
  children,
}: {
  name: string;
  label: string;
  hint?: string;
  mark?: FieldMark;
  children: ReactNode;
}) {
  const isRow = useContext(RowContext);
  if (isRow) {
    return (
      <RowFrame name={name} label={label} hint={hint} mark={mark}>
        {children}
        <FieldError name={name} />
      </RowFrame>
    );
  }
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-slate-800">
        {label}
        <Mark mark={mark} />
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function stripNonDigits(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const clean = input.value.replace(/\D/g, "");
  if (clean !== input.value) input.value = clean;
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  hint?: string;
  mark?: FieldMark;
  // Keeps the field to digits as the person types.
  digitsOnly?: boolean;
};

export function TextInput({ name, label, hint, mark, digitsOnly, ...rest }: InputProps) {
  return (
    <Field name={name} label={label} hint={hint} mark={mark}>
      <input
        id={name}
        name={name}
        className={inputClass}
        inputMode={digitsOnly ? "numeric" : undefined}
        onInput={digitsOnly ? stripNonDigits : undefined}
        {...rest}
      />
    </Field>
  );
}

export function TextArea({
  name,
  label,
  hint,
  mark,
  counter,
  softHint,
  above,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  above?: ReactNode;
  name: string;
  label: string;
  hint?: string;
  mark?: FieldMark;
  counter?: "count" | "charCount";
  softHint?: { after: number; text: string };
}) {
  const [length, setLength] = useState(String(rest.defaultValue ?? "").length);
  const max = rest.maxLength;
  return (
    <Field name={name} label={label} hint={hint} mark={mark}>
      {above}
      <textarea
        id={name}
        name={name}
        className={inputClass}
        rows={3}
        onInput={(e) => setLength(e.currentTarget.value.length)}
        {...rest}
      />
      {(counter || softHint) && (
        <div className="mt-1 flex justify-between gap-3 text-xs">
          <span className="text-danger">{softHint && length > softHint.after ? softHint.text : ""}</span>
          {counter && max && <span className="whitespace-nowrap text-muted">{t.wizard[counter](length, max)}</span>}
        </div>
      )}
    </Field>
  );
}

export function SelectInput({
  name,
  label,
  options,
  placeholder,
  hint,
  mark,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  mark?: FieldMark;
}) {
  return (
    <Field name={name} label={label} hint={hint} mark={mark}>
      <select id={name} name={name} className={inputClass} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CheckGroup({
  name,
  label,
  options,
  selected,
  hint,
  mark,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  hint?: string;
  mark?: FieldMark;
}) {
  const boxes = (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
            <input type="checkbox" className="h-4 w-4" name={name} value={o.value} defaultChecked={selected.includes(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      <FieldError name={name} />
    </>
  );
  const isRow = useContext(RowContext);
  if (isRow) return <RowFrame label={label} hint={hint} mark={mark}>{boxes}</RowFrame>;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-800">
        {label}
        <Mark mark={mark} />
      </legend>
      {boxes}
    </fieldset>
  );
}

const VARIANTS = { primary: btnPrimary, secondary: btnSecondary, dark: btnDark, danger: btnDanger };

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  name,
  value,
}: {
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useContext(FormContext);
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={`${VARIANTS[variant]} ${className}`}>
      {pending ? t.common.saving : children}
    </button>
  );
}

export function ActionButton({
  action,
  children,
  variant = "secondary",
}: {
  action: FormAction;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <ActionForm action={action}>
      <SubmitButton variant={variant}>{children}</SubmitButton>
    </ActionForm>
  );
}
