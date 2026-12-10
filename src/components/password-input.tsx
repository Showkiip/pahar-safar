"use client";

import { useState } from "react";
import { t } from "@/lib/strings";
import { Field, type FieldMark } from "./form";
import { inputClass } from "./ui";

export function PasswordInput({
  name,
  label,
  hint,
  mark,
  autoComplete,
}: {
  name: string;
  label: string;
  hint?: string;
  mark?: FieldMark;
  autoComplete: "current-password" | "new-password";
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field name={name} label={label} hint={hint} mark={mark}>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          maxLength={200}
          className={`${inputClass} pr-16`}
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-pressed={shown}
          aria-controls={name}
          className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-accent"
        >
          {shown ? t.auth.hide : t.auth.show}
        </button>
      </div>
    </Field>
  );
}
