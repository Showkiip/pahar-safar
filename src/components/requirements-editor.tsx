"use client";

import { useState } from "react";
import type { Requirement } from "@/lib/listing-content";
import { t } from "@/lib/strings";
import { FieldError, Mark } from "./form";
import { inputClass } from "./ui";

const w = t.wizard;
type Item = { key: number; text: string; type: "TEXT" | "CHOICE"; options: string; required: boolean };

function Divider({ label }: { label: string }) {
  return (
    <div className="my-7 flex items-center gap-4">
      <span className="h-px flex-1 bg-gray-300" />
      <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">{label}</span>
      <span className="h-px flex-1 bg-gray-300" />
    </div>
  );
}

export function RequirementsEditor({ initial }: { initial: Requirement[] }) {
  const [items, setItems] = useState<Item[]>(initial.map((r, key) => ({ ...r, key, options: r.options.join("\n") })));
  const [nextKey, setNextKey] = useState(initial.length);

  const update = (key: number, patch: Partial<Item>) =>
    setItems(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const payload = items.map(({ text, type, options, required }) => ({
    text,
    type,
    required,
    options: type === "CHOICE" ? options.split("\n").map((o) => o.trim()).filter(Boolean) : [],
  }));

  return (
    <div>
      <input type="hidden" name="requirements" value={JSON.stringify(payload)} />
      <h1 className="text-xl font-semibold">{w.reqTitle}</h1>
      <p className="mt-2 text-sm text-muted">{w.reqIntro}</p>

      <Divider label={w.reqStandard} />
      <p className="mb-4 text-sm text-muted">{w.reqStandardIntro}</p>
      <div className="rounded border border-line p-5">
        <ol className="list-inside list-decimal space-y-1 text-sm font-semibold">
          {w.reqStandardItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </div>

      <Divider label={w.reqYours} />
      <p className="mb-4 text-sm text-muted"><Mark mark="optional" /></p>
      <div className="space-y-4">
        {items.map((item, index) => (
          <div key={item.key} className="space-y-3 rounded border border-line p-5">
            <div className="flex items-center justify-between gap-3">
              <select
                aria-label={w.reqType}
                value={item.type}
                onChange={(e) => update(item.key, { type: e.target.value as Item["type"] })}
                className="min-h-10 bg-transparent text-base font-semibold text-muted outline-none lg:text-xs lg:uppercase lg:tracking-wide"
              >
                <option value="TEXT">{w.reqTypes.TEXT}</option>
                <option value="CHOICE">{w.reqTypes.CHOICE}</option>
              </select>
              <button type="button" className="text-sm font-semibold text-danger" onClick={() => setItems(items.filter((x) => x.key !== item.key))}>
                {w.remove}
              </button>
            </div>
            <div>
              <input
                aria-label={w.reqQuestion}
                data-field={`req.${index}.text`}
                placeholder={w.reqQuestion}
                maxLength={200}
                value={item.text}
                onChange={(e) => update(item.key, { text: e.target.value })}
                className={inputClass}
              />
              <FieldError name={`req.${index}.text`} />
            </div>
            {item.type === "CHOICE" && (
              <div>
                <textarea
                  aria-label={w.reqOptions}
                  data-field={`req.${index}.options`}
                  placeholder={w.reqOptions}
                  rows={3}
                  value={item.options}
                  onChange={(e) => update(item.key, { options: e.target.value })}
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-muted">{w.reqOptionsHint}</p>
                <FieldError name={`req.${index}.options`} />
              </div>
            )}
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input type="checkbox" checked={item.required} onChange={(e) => update(item.key, { required: e.target.checked })} />
              {w.reqRequired}
            </label>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-5 rounded-md border border-accent px-4 py-2.5 text-sm font-semibold text-accent"
        onClick={() => {
          setItems([...items, { key: nextKey, text: "", type: "TEXT", options: "", required: false }]);
          setNextKey(nextKey + 1);
        }}
      >
        {w.addQuestion}
      </button>
    </div>
  );
}
