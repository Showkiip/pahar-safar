"use client";

import { useState } from "react";
import type { ExtraKey } from "@/lib/categories";
import type { Extra } from "@/lib/listing-content";
import { t } from "@/lib/strings";
import { FieldError, Mark, stripNonDigits } from "./form";

const w = t.wizard;
const MAX_CUSTOM = 3;
const smallInput = "rounded-md border border-gray-300 bg-white px-3 py-2 text-base lg:text-sm outline-none focus:border-accent";

type Row = { key: string; label?: string; custom: boolean; on: boolean; price: string; charge: Extra["charge"] };

export function ExtrasEditor({ presets, initial, unitLabel }: { presets: ExtraKey[]; initial: Extra[]; unitLabel: string }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const saved = new Map(initial.map((e) => [e.key, e]));
    const fixed: Row[] = presets.map((key) => {
      const extra = saved.get(key);
      return { key, custom: false, on: Boolean(extra), price: extra ? String(extra.price) : "", charge: extra?.charge ?? "BOOKING" };
    });
    const custom: Row[] = initial
      .filter((e) => e.key.startsWith("custom-"))
      .map((e) => ({ key: e.key, label: e.label ?? "", custom: true, on: true, price: String(e.price), charge: e.charge }));
    return [...fixed, ...custom];
  });
  const [next, setNext] = useState(() => initial.length + 1);

  const update = (key: string, patch: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const payload = rows.filter((r) => r.on).map(({ key, label, price, charge }) => ({ key, label, price, charge }));
  const customCount = rows.filter((r) => r.custom).length;

  return (
    <section>
      <input type="hidden" name="extras" value={JSON.stringify(payload)} />
      <h2 className="text-base font-semibold text-gray-600">
        {w.extrasTitle}
        <Mark mark="optional" />
      </h2>
      <p className="mb-4 mt-1 text-sm text-muted">{w.extrasIntro}</p>
      <div className="divide-y divide-gray-300 border border-gray-300 bg-white">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0 flex-1 basis-48">
              {row.custom ? (
                <>
                  <input
                    aria-label={w.extraNamePlaceholder}
                    data-field={`extra.${row.key}.label`}
                    placeholder={w.extraNamePlaceholder}
                    maxLength={40}
                    value={row.label ?? ""}
                    onChange={(e) => update(row.key, { label: e.target.value })}
                    className={`${smallInput} w-full`}
                  />
                  <FieldError name={`extra.${row.key}.label`} />
                </>
              ) : (
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={row.on}
                    onChange={(e) => update(row.key, { on: e.target.checked })}
                    className="h-5 w-5"
                  />
                  {t.extras[row.key as ExtraKey]}
                </label>
              )}
            </div>
            {row.on && (
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  {w.forAnExtra}
                  <span className={`${smallInput} flex w-32 items-center gap-1`}>
                    Rs
                    <input
                      aria-label={`${row.label ?? t.extras[row.key as ExtraKey]} ${w.price}`}
                      data-field={`extra.${row.key}.price`}
                      inputMode="numeric"
                      maxLength={7}
                      value={row.price}
                      onInput={stripNonDigits}
                      onChange={(e) => update(row.key, { price: e.target.value })}
                      className="w-full bg-transparent text-ink outline-none"
                    />
                  </span>
                  <select
                    aria-label={w.perBooking}
                    value={row.charge}
                    onChange={(e) => update(row.key, { charge: e.target.value as Extra["charge"] })}
                    className={smallInput}
                  >
                    <option value="BOOKING">{w.perBooking}</option>
                    <option value="UNIT">{unitLabel}</option>
                  </select>
                  {row.custom && (
                    <button type="button" className="font-semibold text-danger" onClick={() => setRows(rows.filter((r) => r.key !== row.key))}>
                      {w.remove}
                    </button>
                  )}
                </div>
                <FieldError name={`extra.${row.key}.price`} />
              </div>
            )}
          </div>
        ))}
      </div>
      {customCount < MAX_CUSTOM && (
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-accent"
          onClick={() => {
            setRows([...rows, { key: `custom-${next}`, label: "", custom: true, on: true, price: "", charge: "BOOKING" }]);
            setNext(next + 1);
          }}
        >
          {w.addExtra}
        </button>
      )}
    </section>
  );
}
