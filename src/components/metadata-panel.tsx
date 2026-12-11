"use client";

import { numberChoices, type FieldDef, type FieldValues } from "@/lib/categories";
import { t } from "@/lib/strings";
import { FieldError, Mark, stripNonDigits } from "./form";
import { inputClass } from "./ui";

const PREFIX = "attr.";

// Options are pills that wrap onto new lines, so long names never overlap. The real
// checkbox or radio stays in the form (visually hidden) and keeps keyboard support.
const pillClass =
  "group inline-flex min-h-10 cursor-pointer select-none items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-slate-400 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-dark has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40";

function Tick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="hidden h-4 w-4 group-has-[:checked]:block" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}

function Control({ def, value }: { def: FieldDef; value: unknown }) {
  const name = PREFIX + def.name;
  const label = t.fields[def.name];
  if (def.type === "select" || def.type === "multi") {
    const isMulti = def.type === "multi";
    return (
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {(def.options ?? []).map((o) => (
          <label key={o} className={pillClass}>
            <input
              type={isMulti ? "checkbox" : "radio"}
              name={name}
              value={o}
              defaultChecked={isMulti ? ((value as string[]) ?? []).includes(o) : value === o}
              className="sr-only"
            />
            <Tick />
            {t.options[o]}
          </label>
        ))}
      </div>
    );
  }
  if (def.type === "checkbox") {
    return (
      <label className={pillClass}>
        <input type="checkbox" name={name} defaultChecked={Boolean(value)} className="sr-only" />
        <Tick />
        {t.wizard.yes}
      </label>
    );
  }
  if (def.asSelect) {
    return (
      <select name={name} aria-label={label} defaultValue={value === undefined ? "" : String(value)} className={inputClass}>
        <option value="">{t.wizard.select}</option>
        {numberChoices(def).map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
      </select>
    );
  }
  if (def.type === "number") {
    return <input name={name} aria-label={label} inputMode="numeric" onInput={stripNonDigits} defaultValue={value as number} className={inputClass} />;
  }
  return (
    <input
      name={name}
      aria-label={label}
      type={def.type === "time" ? "time" : "text"}
      maxLength={60}
      defaultValue={(value as string) ?? ""}
      className={inputClass}
    />
  );
}

// Every detail is shown at once as a plain list of labelled fields: simpler than tabs
// and nothing is hidden from the vendor.
export function MetadataPanel({ defs, values }: { defs: FieldDef[]; values: FieldValues }) {
  return (
    <div className="space-y-6 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
      {defs.map((def) => (
        <div key={def.name}>
          <p className="mb-2 text-sm font-semibold text-ink">
            {t.fields[def.name]}
            <Mark mark={def.required ? "required" : "optional"} />
          </p>
          <Control def={def} value={values[def.name]} />
          <FieldError name={PREFIX + def.name} />
        </div>
      ))}
    </div>
  );
}
