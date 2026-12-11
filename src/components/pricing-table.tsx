"use client";

import { useState } from "react";
import { numberChoices, type FieldDef } from "@/lib/categories";
import { t } from "@/lib/strings";
import { FieldError, stripNonDigits, useFormErrors } from "./form";

export type TierKey = "BASIC" | "STANDARD" | "PREMIUM";
export type TierValues = {
  tier: TierKey;
  name?: string;
  price?: number;
  details?: string;
  fields: Record<string, unknown>;
};

const w = t.wizard;
const cellInput = "w-full bg-transparent px-3 py-3 text-base lg:text-sm outline-none focus:bg-accent-soft";
const labelCell = "bg-gray-50 px-3 py-3 text-xs text-muted md:px-5 md:text-sm";

// One set of inputs: desktop shows the tiers as columns, phones show one at a
// time. Hidden tiers still submit.
export function PricingTable({
  tiers,
  defs,
  initialOffer,
  unitLabel,
}: {
  tiers: TierValues[];
  defs: FieldDef[];
  initialOffer: boolean;
  unitLabel: string;
}) {
  const [offer, setOffer] = useState(initialOffer);
  const [active, setActive] = useState<TierKey>("BASIC");
  const errors = useFormErrors();

  const visible = offer ? tiers : tiers.filter((x) => x.tier === "BASIC");
  const current = visible.some((x) => x.tier === active) ? active : "BASIC";
  const gridCols = offer
    ? "grid grid-cols-[96px_minmax(0,1fr)] md:grid-cols-[190px_repeat(3,minmax(0,1fr))]"
    : "grid grid-cols-[96px_minmax(0,1fr)] md:grid-cols-[190px_minmax(0,1fr)]";

  const tierHasError = (tier: TierKey) => Object.keys(errors).some((key) => key.startsWith(`${tier}.`));
  const cellClass = (tier: TierKey) => `border-l border-gray-300 ${tier === current ? "" : "hidden md:block"}`;

  const row = (label: string, render: (tier: TierValues) => React.ReactNode) => (
    <div className={`${gridCols} border-t border-gray-300`}>
      <div className={labelCell}>{label}</div>
      {visible.map((tier) => (
        <div key={tier.tier} className={cellClass(tier.tier)}>
          {render(tier)}
        </div>
      ))}
    </div>
  );

  const error = (name: string) => (
    <div className="px-3 empty:hidden [&>p]:mb-2 [&>p]:mt-0 [&>p]:text-xs">
      <FieldError name={name} />
    </div>
  );

  const dynamic = (def: FieldDef, tier: TierValues) => {
    const name = `${tier.tier}.f.${def.name}`;
    const label = `${t.tiers[tier.tier]} ${t.fields[def.name]}`;
    const value = tier.fields[def.name];
    if (def.type === "checkbox") {
      return (
        <div className="flex h-full items-center justify-center py-3">
          <input type="checkbox" name={name} aria-label={label} defaultChecked={Boolean(value)} className="h-5 w-5" />
        </div>
      );
    }
    if (def.type === "select" || def.asSelect) {
      const options =
        def.type === "select"
          ? (def.options ?? []).map((o) => ({ value: o, label: t.options[o] }))
          : numberChoices(def).map((n) => ({ value: String(n), label: String(n) }));
      return (
        <>
          <select name={name} aria-label={label} defaultValue={value === undefined ? "" : String(value)} className={cellInput}>
            <option value="">{w.select.toUpperCase()}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          {error(name)}
        </>
      );
    }
    return (
      <>
        <input
          name={name}
          aria-label={label}
          maxLength={60}
          inputMode={def.type === "number" ? "numeric" : undefined}
          onInput={def.type === "number" ? stripNonDigits : undefined}
          defaultValue={(value as string | number) ?? ""}
          className={cellInput}
        />
        {error(name)}
      </>
    );
  };

  return (
    <div>
      <input type="hidden" name="offerPackages" value={offer ? "on" : "off"} />
      <div className="flex items-center justify-between border-b border-gray-300 pb-6">
        <h1 className="text-3xl font-normal text-gray-600">{w.pricingTitle}</h1>
        <label className="flex items-center gap-3 text-sm text-muted">
          {w.offerPackages}
          <input type="checkbox" role="switch" checked={offer} onChange={(e) => setOffer(e.target.checked)} className="peer sr-only" />
          <span className="relative h-6 w-11 rounded-full bg-gray-300 peer-checked:bg-ink">
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${offer ? "left-[22px]" : "left-0.5"}`} />
          </span>
        </label>
      </div>

      <h2 className="mb-4 mt-8 text-base font-semibold text-gray-600">{w.packagesTitle}</h2>

      {offer && (
        <div className="mb-3 flex gap-1.5 md:hidden">
          {visible.map(({ tier }) => (
            <button
              key={tier}
              type="button"
              onClick={() => setActive(tier)}
              aria-pressed={tier === current}
              className={`flex-1 rounded-md border px-2 py-2 text-sm font-semibold ${
                tier === current ? "border-ink bg-ink text-white" : "border-line bg-white"
              }`}
            >
              {t.tiers[tier]}
              {tierHasError(tier) && <span className={tier === current ? "" : "text-danger"}> !</span>}
            </button>
          ))}
        </div>
      )}

      <div className="overflow-hidden border border-gray-300 bg-white">
        <div className={gridCols}>
          <div className="bg-gray-50" />
          {visible.map(({ tier }) => (
            <div key={tier} className={`${cellClass(tier)} bg-gray-100 px-4 py-4 text-sm font-semibold uppercase tracking-wide text-gray-600`}>
              {t.tiers[tier]}
            </div>
          ))}
        </div>

        {row(`${w.packageName} *`, (tier) => (
          <>
            <textarea
              name={`${tier.tier}.name`}
              aria-label={`${t.tiers[tier.tier]} ${w.packageName}`}
              placeholder={w.packageNamePlaceholder}
              rows={2}
              maxLength={35}
              defaultValue={tier.name}
              className={`${cellInput} block resize-none`}
            />
            {error(`${tier.tier}.name`)}
          </>
        ))}
        {row(`${w.packageDetails} *`, (tier) => (
          <>
            <textarea
              name={`${tier.tier}.details`}
              aria-label={`${t.tiers[tier.tier]} ${w.packageDetails}`}
              placeholder={w.packageDetailsPlaceholder}
              rows={4}
              maxLength={100}
              defaultValue={tier.details}
              className={`${cellInput} block resize-none`}
            />
            {error(`${tier.tier}.details`)}
          </>
        ))}
        {defs.map((def) => (
          <div key={def.name}>{row(`${t.fields[def.name]}${def.required ? " *" : ""}`, (tier) => dynamic(def, tier))}</div>
        ))}
        {row(`${w.price} ${unitLabel} *`, (tier) => (
          <>
            <div className="flex items-center pl-3">
              <span className="text-sm text-muted">Rs</span>
              <input
                name={`${tier.tier}.price`}
                aria-label={`${t.tiers[tier.tier]} ${w.price}`}
                inputMode="numeric"
                maxLength={8}
                onInput={stripNonDigits}
                defaultValue={tier.price}
                className={`${cellInput} font-semibold`}
              />
            </div>
            {error(`${tier.tier}.price`)}
          </>
        ))}
      </div>
    </div>
  );
}
