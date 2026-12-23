"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { FormAction, FormState } from "@/lib/form";
import { t } from "@/lib/strings";
import { actionButtonClass, Icon, iconButtonClass, type ActionTone } from "./admin-icons";
import { inputClass } from "./ui";

const TOAST_EVENT = "admin-toast";
type ToastTone = "success" | "error";

export function toast(message: string, tone: ToastTone = "success") {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, tone } }));
}

// Short messages in the corner after an action. It lives in the admin frame, so a
// message still shows when the row that started it has left the table.
export function Toaster() {
  const [items, setItems] = useState<{ id: number; message: string; tone: ToastTone }[]>([]);
  useEffect(() => {
    let next = 0;
    const onToast = (event: Event) => {
      const { message, tone } = (event as CustomEvent<{ message: string; tone: ToastTone }>).detail;
      const id = ++next;
      setItems((list) => [...list.slice(-3), { id, message, tone }]);
      window.setTimeout(() => setItems((list) => list.filter((item) => item.id !== id)), tone === "error" ? 7000 : 4000);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1 ${
            item.tone === "error" ? "bg-white text-red-700 ring-red-200" : "bg-slate-900 text-white ring-slate-900"
          }`}
        >
          <Icon name={item.tone === "error" ? "x" : "check"} className={`mt-0.5 h-4 w-4 flex-none ${item.tone === "error" ? "text-red-500" : "text-emerald-400"}`} />
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}

type Trigger = {
  label: string;
  icon?: string;
  // "icon" is a small square button for table rows; "button" has text.
  variant?: "icon" | "button";
  tone?: ActionTone;
};

function TriggerContent({ label, icon, variant = "icon", pending }: Trigger & { pending?: boolean }) {
  if (variant === "icon") return <Icon name={icon ?? "check"} className="h-[18px] w-[18px]" />;
  return (
    <>
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {pending ? t.admin.ui.working : label}
    </>
  );
}

function hasErrors(state: FormState) {
  return Boolean(state.error || Object.keys(state.fieldErrors ?? {}).length);
}

// Runs an action with one click, for safe steps such as approving or showing a review.
export function QuickAction({ action, success, then, ...trigger }: Trigger & { action: FormAction; success?: string; then?: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const variant = trigger.variant ?? "icon";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await action({}, data);
      if (hasErrors(result)) toast(result.error ?? Object.values(result.fieldErrors ?? {})[0], "error");
      else {
        toast(result.notice ?? success ?? t.admin.ui.done);
        if (then) router.push(then);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="inline-flex">
      <button
        type="submit"
        disabled={pending}
        title={trigger.label}
        aria-label={variant === "icon" ? trigger.label : undefined}
        className={variant === "icon" ? iconButtonClass(trigger.tone) : actionButtonClass(trigger.tone)}
      >
        <TriggerContent {...trigger} pending={pending} />
      </button>
    </form>
  );
}

// Opens a dialog to confirm a step, and to ask for a reason when the step needs one.
export function ActionDialog({
  action,
  title,
  body,
  confirmLabel,
  reason,
  success,
  then,
  children,
  dialogIcon,
  ...trigger
}: Trigger & {
  action: FormAction;
  title: string;
  body?: string;
  confirmLabel?: string;
  // Adds a required reason box, sent as the "reason" field.
  reason?: boolean | { label?: string; hint?: string };
  success?: string;
  // Where to go after it worked, such as back to the list after a delete.
  then?: string;
  // Extra fields for the dialog's form.
  children?: ReactNode;
  // The icon at the top of the dialog. Defaults to a check, or a stop sign for danger.
  dialogIcon?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(0);
  const variant = trigger.variant ?? "icon";

  function open() {
    setOpened((n) => n + 1);
    dialog.current?.showModal();
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        title={trigger.label}
        aria-label={variant === "icon" ? trigger.label : undefined}
        aria-haspopup="dialog"
        className={variant === "icon" ? iconButtonClass(trigger.tone) : actionButtonClass(trigger.tone)}
      >
        <TriggerContent {...trigger} />
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[30rem] max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-0 text-left text-ink shadow-2xl backdrop:bg-slate-900/50"
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      >
        {opened > 0 && (
          <DialogForm
            key={opened}
            action={action}
            title={title}
            body={body}
            confirmLabel={confirmLabel ?? trigger.label}
            tone={trigger.tone ?? "neutral"}
            reason={reason}
            success={success}
            then={then}
            icon={dialogIcon}
            onClose={() => dialog.current?.close()}
          >
            {children}
          </DialogForm>
        )}
      </dialog>
    </>
  );
}

function DialogForm({
  action,
  title,
  body,
  confirmLabel,
  tone,
  reason,
  success,
  then,
  icon,
  onClose,
  children,
}: {
  action: FormAction;
  title: string;
  body?: string;
  confirmLabel: string;
  tone: ActionTone;
  reason?: boolean | { label?: string; hint?: string };
  success?: string;
  then?: string;
  icon?: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [state, setState] = useState<FormState>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const id = useId();
  const reasonOptions = typeof reason === "object" ? reason : {};

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await action({}, data);
      if (hasErrors(result)) {
        setState(result);
        return;
      }
      onClose();
      toast(result.notice ?? success ?? t.admin.ui.done);
      if (then) router.push(then);
    });
  }

  const confirmTone: ActionTone = tone === "neutral" ? "primary" : tone;
  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby={`${id}-title`}>
      <div className="flex gap-4 p-6">
        <span
          className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ${
            confirmTone === "danger" ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
          }`}
        >
          <Icon name={icon ?? (confirmTone === "danger" ? "ban" : "check")} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          {body && <p className="mt-1 text-sm leading-6 text-slate-600">{body}</p>}
          {state.error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {state.error}
            </p>
          )}
          {reason && (
            <div className="mt-4">
              <label htmlFor={`${id}-reason`} className="mb-1 block text-sm font-medium">
                {reasonOptions.label ?? t.admin.reason}
                <span className="text-danger"> *</span>
              </label>
              <textarea
                id={`${id}-reason`}
                name="reason"
                rows={3}
                maxLength={500}
                required
                autoFocus
                className={inputClass}
                aria-invalid={Boolean(state.fieldErrors?.reason)}
                aria-describedby={`${id}-reason-hint`}
              />
              <p id={`${id}-reason-hint`} className={`mt-1 text-xs ${state.fieldErrors?.reason ? "text-danger" : "text-muted"}`}>
                {state.fieldErrors?.reason ?? reasonOptions.hint ?? t.admin.ui.reasonPlaceholder}
              </p>
            </div>
          )}
          {children}
        </div>
      </div>
      <div className="flex justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-6 py-3">
        <button type="button" onClick={onClose} className={actionButtonClass("neutral")} autoFocus={!reason}>
          {t.admin.ui.cancel}
        </button>
        <button type="submit" disabled={pending} className={confirmTone === "danger" ? "inline-flex items-center justify-center rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50" : actionButtonClass("primary")}>
          {pending ? t.admin.ui.working : confirmLabel}
        </button>
      </div>
    </form>
  );
}
