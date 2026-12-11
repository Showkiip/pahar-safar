"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { numberChoices, type FieldDef, type FieldValues } from "@/lib/categories";
import { t } from "@/lib/strings";
import { FieldError, Mark, stripNonDigits, useFormErrors } from "./form";
import { inputClass } from "./ui";

const PREFIX = "attr.";

function isFilled(section: Element, def: FieldDef) {
  if (def.type === "checkbox") return true;
  if (def.type === "select" || def.type === "multi") return Boolean(section.querySelector("input:checked"));
  const control = section.querySelector<HTMLInputElement | HTMLSelectElement>("input, select");
  return Boolean(control?.value);
}

function Control({ def, value }: { def: FieldDef; value: unknown }) {
  const name = PREFIX + def.name;
  const label = t.fields[def.name];
  if (def.type === "select" || def.type === "multi") {
    const isMulti = def.type === "multi";
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(def.options ?? []).map((o) => (
          <label key={o} className="flex min-h-10 items-center gap-2.5 text-sm">
            <input
              type={isMulti ? "checkbox" : "radio"}
              name={name}
              value={o}
              defaultChecked={isMulti ? ((value as string[]) ?? []).includes(o) : value === o}
              className="h-4 w-4"
            />
            {t.options[o]}
          </label>
        ))}
      </div>
    );
  }
  if (def.type === "checkbox") {
    return (
      <label className="flex min-h-10 items-center gap-2.5 text-sm">
        <input type="checkbox" name={name} defaultChecked={Boolean(value)} className="h-4 w-4" />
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

// Every section stays in the form while hidden, so all of them submit together.
export function MetadataPanel({ defs, values }: { defs: FieldDef[]; values: FieldValues }) {
  const [active, setActive] = useState(defs[0]?.name);
  const [filled, setFilled] = useState<Record<string, boolean>>({});
  const root = useRef<HTMLDivElement>(null);
  const errors = useFormErrors();
  const firstError = defs.find((d) => errors[PREFIX + d.name])?.name;

  const measure = useCallback(() => {
    if (!root.current) return;
    const next: Record<string, boolean> = {};
    for (const def of defs) {
      const section = root.current.querySelector(`[data-field="${def.name}"]`);
      next[def.name] = Boolean(section && isFilled(section, def));
    }
    setFilled(next);
  }, [defs]);

  useEffect(measure, [measure]);
  useEffect(() => {
    if (firstError) setActive(firstError);
  }, [firstError]);

  return (
    <div ref={root} onChange={measure} className="flex flex-col border border-gray-300 md:flex-row">
      <div className="flex-none border-b border-gray-300 bg-gray-50 md:w-52 md:border-b-0 md:border-r">
        {defs.map((def) => {
          const hasError = Boolean(errors[PREFIX + def.name]);
          return (
            <button
              key={def.name}
              type="button"
              onClick={() => setActive(def.name)}
              aria-pressed={def.name === active}
              className={`flex w-full items-center justify-between gap-2 border-b border-line px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wide last:border-b-0 ${
                def.name === active ? "bg-white text-ink" : "text-muted"
              }`}
            >
              <span>
                {t.fields[def.name]}
                {def.required ? " *" : ""}
              </span>
              {hasError ? (
                <span className="text-danger">!</span>
              ) : (
                filled[def.name] && <span aria-hidden="true" className="text-accent">✓</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="min-w-0 flex-1 p-5">
        {defs.map((def) => (
          <div key={def.name} data-field={def.name} className={def.name === active ? "" : "hidden"}>
            <p className="mb-4 text-sm font-semibold">
              {t.fields[def.name]}
              <Mark mark={def.required ? "required" : "optional"} />
            </p>
            <Control def={def} value={values[def.name]} />
            <FieldError name={PREFIX + def.name} />
          </div>
        ))}
      </div>
    </div>
  );
}
