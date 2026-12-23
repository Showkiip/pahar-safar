"use client";

import { useState } from "react";
import { createTripRequest } from "@/actions/trip-request";
import { t } from "@/lib/strings";
import { MAX_PEOPLE, NOTE_MIN, REQUEST_NOTE_MAX, STAY_LEVELS, TOUR_SERVICES } from "@/lib/trip-requests";
import { ActionForm, FieldError, Mark, SelectInput, SubmitButton, TextArea, TextInput } from "./form";
import { cardClass } from "./ui";

type Option = { id: string; name: string };

// Pills for choosing several options; the real checkboxes stay in the form.
const pill =
  "group inline-flex min-h-10 cursor-pointer select-none items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:border-slate-400 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-dark has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40";

function Tick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="hidden h-4 w-4 group-has-[:checked]:block" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}

export function TripRequestForm({
  categories,
  cities,
  phone,
  tomorrow,
}: {
  categories: Option[];
  cities: Option[];
  phone: string;
  tomorrow: string;
}) {
  const r = t.requests;
  const [kind, setKind] = useState<"SERVICE" | "TOUR">("SERVICE");
  const isTour = kind === "TOUR";

  return (
    <ActionForm action={createTripRequest} className={`${cardClass} space-y-6 sm:p-6`}>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-800">
          {r.kindTitle}
          <Mark mark="required" />
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["SERVICE", "TOUR"] as const).map((value) => (
            <label
              key={value}
              className="flex cursor-pointer gap-3 rounded-xl border border-slate-300 bg-white p-4 hover:border-slate-400 has-[:checked]:border-accent has-[:checked]:bg-accent-soft/60 has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40"
            >
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="mt-1 h-4 w-4 flex-none" />
              <span>
                <span className="block font-semibold text-ink">{r.kinds[value].title}</span>
                <span className="mt-0.5 block text-sm text-muted">{r.kinds[value].text}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError name="kind" />
      </fieldset>

      {isTour ? (
        <>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-slate-800">
              {r.places}
              <Mark mark="required" />
            </legend>
            <p className="mb-2 text-xs text-slate-500">{r.placesHint}</p>
            <div className="flex flex-wrap gap-2">
              {cities.map((city) => (
                <label key={city.id} className={pill}>
                  <input type="checkbox" name="places" value={city.id} className="sr-only" />
                  <Tick />
                  {city.name}
                </label>
              ))}
            </div>
            <FieldError name="places" />
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-800">
              {r.tourServices}
              <Mark mark="required" />
            </legend>
            <div className="flex flex-wrap gap-2">
              {TOUR_SERVICES.map((service) => (
                <label key={service} className={pill}>
                  <input type="checkbox" name="services" value={service} defaultChecked className="sr-only" />
                  <Tick />
                  {r.serviceNames[service]}
                </label>
              ))}
            </div>
            <FieldError name="services" />
          </fieldset>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectInput
            name="categoryId"
            label={r.category}
            mark="required"
            placeholder={t.wizard.select}
            defaultValue=""
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <SelectInput
            name="locationId"
            label={r.city}
            mark="required"
            placeholder={t.wizard.select}
            defaultValue=""
            options={cities.map((c) => ({ value: c.id, label: c.name }))}
          />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="startDate" type="date" min={tomorrow} label={r.startDate} mark="required" />
        <TextInput name="endDate" type="date" min={tomorrow} label={r.endDate} mark="required" />
        <TextInput name="people" label={r.people} mark="required" digitsOnly maxLength={2} defaultValue="2" hint={`1 to ${MAX_PEOPLE}`} />
        {isTour ? (
          <SelectInput
            name="stayLevel"
            label={r.stayLevel}
            mark="optional"
            defaultValue=""
            options={[{ value: "", label: r.stayLevelAny }, ...STAY_LEVELS.map((level) => ({ value: level, label: r.stayLevels[level] }))]}
          />
        ) : null}
        <TextInput name="budget" label={r.budget} mark="optional" digitsOnly maxLength={9} hint={r.budgetHint} />
      </div>
      <TextArea
        key={kind}
        name="note"
        label={r.note}
        mark="required"
        hint={r.noteHint}
        placeholder={isTour ? r.tourNotePlaceholder : r.notePlaceholder}
        rows={isTour ? 5 : 4}
        minLength={NOTE_MIN}
        maxLength={REQUEST_NOTE_MAX}
        counter="charCount"
      />
      <TextInput
        name="contactPhone"
        type="tel"
        label={r.phone}
        mark="required"
        hint={r.phoneHint}
        autoComplete="tel"
        defaultValue={phone}
        maxLength={20}
      />
      <SubmitButton className="w-full sm:w-auto">{r.submit}</SubmitButton>
    </ActionForm>
  );
}
