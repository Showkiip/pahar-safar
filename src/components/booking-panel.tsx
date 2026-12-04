"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_CONFIG, billableUnits, type ActiveCategoryKey } from "@/lib/categories";
import type { FormAction } from "@/lib/form";
import { formatPrice } from "@/lib/format";
import type { Extra, Requirement } from "@/lib/listing-content";
import { extraAmount } from "@/lib/listing-content";
import { t } from "@/lib/strings";
import { ActionForm, SelectInput, SubmitButton, TextArea, TextInput } from "./form";
import { btnDark } from "./ui";

export type PanelPackage = {
  id: string;
  tier: "BASIC" | "STANDARD" | "PREMIUM";
  name: string;
  price: number;
  details: string;
  rows: { label: string; value: string }[];
  maxPeople: number;
};

export type PanelExtra = Extra & { name: string };

type Mode = "book" | "login" | "own" | "notLive";

export function BookingPanel({
  packages,
  categoryKey,
  mode,
  loginHref,
  action,
  defaultPhone,
  today,
  questions,
  extras,
}: {
  packages: PanelPackage[];
  categoryKey: ActiveCategoryKey;
  mode: Mode;
  loginHref: string;
  action: FormAction;
  defaultPhone: string;
  today: string;
  questions: Requirement[];
  extras: PanelExtra[];
}) {
  const [selectedId, setSelectedId] = useState(packages[0]?.id);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  const selected = packages.find((p) => p.id === selectedId) ?? packages[0];
  if (!selected) return null;

  const b = t.booking;
  const unitKey = CATEGORY_CONFIG[categoryKey].unit;
  const unit = t.units[unitKey];
  const isStay = categoryKey === "STAY";
  const units = startDate && endDate ? billableUnits(categoryKey, startDate, endDate) : 0;
  const extrasTotal = extras.filter((e) => picked.includes(e.key)).reduce((sum, e) => sum + extraAmount(e, Math.max(units, 1)), 0);
  const ticks = selected.rows.filter((r) => r.value === t.common.yes || r.value === t.common.no);
  const facts = selected.rows.filter((r) => !ticks.includes(r));

  return (
    <div>
      <div className="border border-gray-300">
        <div role="tablist" className="flex">
          {packages.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === selected.id}
              onClick={() => setSelectedId(p.id)}
              className={`flex-1 border-b-2 border-l border-l-gray-300 px-2 py-4 text-sm font-semibold first:border-l-0 ${
                p.id === selected.id ? "border-b-ink text-ink" : "border-b-gray-300 bg-gray-50 text-muted"
              }`}
            >
              {t.tiers[p.tier]}
            </button>
          ))}
        </div>

        <div className="p-5">
          <h3 className="font-semibold">{selected.name}</h3>
          <p className="mt-2 text-xl">
            {formatPrice(selected.price)} <span className="text-xs text-muted">{unit.per}</span>
          </p>
          <p className="mt-3 text-sm leading-6 text-muted">{selected.details}</p>
          {facts.length > 0 && (
            <dl className="mt-3 space-y-1 text-sm">
              {facts.map((row) => (
                <div key={row.label} className="flex justify-between gap-4">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className="text-right font-medium">{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {ticks.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm text-muted">
              {ticks.map((row) => (
                <li key={row.label} className="flex gap-2">
                  <span aria-hidden="true" className={row.value === t.common.yes ? "font-bold text-ink" : "text-gray-300"}>✓</span>
                  {row.label}
                </li>
              ))}
            </ul>
          )}

          {mode === "login" && (
            <Link href={loginHref} className={`${btnDark} mt-5 w-full`}>{b.signInToBook}</Link>
          )}
          {mode === "own" && <p className="mt-4 text-sm text-muted">{b.ownListing}</p>}
          {mode === "notLive" && <p className="mt-4 text-sm text-muted">{b.notLive}</p>}

          {mode === "book" && !showForm && (
            <button type="button" onClick={() => setShowForm(true)} className={`${btnDark} mt-5 w-full gap-2`}>
              {b.continue} <span aria-hidden="true">→</span>
            </button>
          )}

          {mode === "book" && showForm && (
            <ActionForm action={action} className="mt-5 space-y-3 border-t border-line pt-5">
              <input type="hidden" name="packageId" value={selected.id} />
              <div className="grid grid-cols-2 gap-3">
                <TextInput name="startDate" type="date" min={today} mark="required" label={isStay ? b.checkIn : b.startDate} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                <TextInput name="endDate" type="date" min={startDate || today} mark="required" label={isStay ? b.checkOut : b.endDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <TextInput name="people" digitsOnly maxLength={2} mark="required" defaultValue={Math.min(2, selected.maxPeople)} label={b.people} hint={b.peopleHint(selected.maxPeople)} />
              <TextInput name="contactPhone" type="tel" inputMode="tel" maxLength={16} mark="required" defaultValue={defaultPhone.replace(/^\+92/, "0")} label={b.phone} hint={b.phoneHint} />
              {extras.length > 0 && (
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">{b.extras}</legend>
                  <div className="space-y-1.5">
                    {extras.map((extra) => (
                      <label key={extra.key} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            name="extras"
                            value={extra.key}
                            checked={picked.includes(extra.key)}
                            onChange={(e) => setPicked(e.target.checked ? [...picked, extra.key] : picked.filter((k) => k !== extra.key))}
                          />
                          {extra.name}
                        </span>
                        <span className="whitespace-nowrap text-muted">
                          +{formatPrice(extra.price)} {extra.charge === "UNIT" ? unit.per : t.wizard.perBooking}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {questions.map((question, i) =>
                question.type === "CHOICE" ? (
                  <SelectInput
                    key={i}
                    name={`answer.${i}`}
                    label={question.text}
                    mark={question.required ? "required" : "optional"}
                    placeholder={t.wizard.select}
                    defaultValue=""
                    options={question.options.map((o) => ({ value: o, label: o }))}
                  />
                ) : (
                  <TextArea key={i} name={`answer.${i}`} label={question.text} mark={question.required ? "required" : "optional"} rows={2} maxLength={500} />
                ),
              )}
              <TextArea name="message" label={b.message} mark="optional" maxLength={1000} />
              {units > 0 && (
                <p className="flex justify-between text-sm">
                  <span className="text-muted">
                    {b.estimate} ({unit.count(units)})
                  </span>
                  <span className="font-semibold">{formatPrice(selected.price * units + extrasTotal)}</span>
                </p>
              )}
              <SubmitButton variant="dark" className="w-full">{b.submit}</SubmitButton>
              <p className="text-center text-xs text-muted">{b.noPaymentNote}</p>
            </ActionForm>
          )}
        </div>
      </div>
    </div>
  );
}
