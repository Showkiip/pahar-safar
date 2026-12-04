"use client";

import { useState, type ReactNode } from "react";
import { CATEGORY_CONFIG, PHASE_ONE_CATEGORIES, isActiveCategory, type FieldValues } from "@/lib/categories";
import { t } from "@/lib/strings";
import { RowFrame, SelectInput } from "./form";
import { MetadataPanel } from "./metadata-panel";

const w = t.wizard;

export function OverviewFields({
  initialCategory,
  locked,
  attributes,
  location,
}: {
  initialCategory: string;
  locked: boolean;
  attributes: FieldValues;
  location: ReactNode;
}) {
  const [category, setCategory] = useState(initialCategory);
  return (
    <>
      <SelectInput
        name="category"
        label={w.category}
        hint={w.categoryHint}
        options={PHASE_ONE_CATEGORIES.map((key) => ({ value: key, label: t.categories[key].name }))}
        placeholder={w.select}
        mark="required"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        disabled={locked}
      />
      <RowFrame label={w.locationLabel} hint={w.locationHint} mark="required">
        {location}
      </RowFrame>
      <RowFrame label={w.metadata} hint={w.metadataHint}>
        {isActiveCategory(category) ? (
          <MetadataPanel key={category} defs={CATEGORY_CONFIG[category].attributeFields} values={attributes} />
        ) : (
          <p className="border border-dashed border-gray-300 p-5 text-sm text-muted">{w.metadataEmpty}</p>
        )}
      </RowFrame>
    </>
  );
}
