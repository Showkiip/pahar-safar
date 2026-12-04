import type { CategoryKey, DocumentType } from "@prisma/client";
import { t } from "./strings";

// Fields that differ by category. The wizard renders from these definitions and
// the server validates against them, so adding a category only touches this file.
export type FieldName = keyof typeof t.fields;
export type OptionName = keyof typeof t.options;
export type ExtraKey = keyof typeof t.extras;

export type FieldDef = {
  name: FieldName;
  type: "text" | "number" | "select" | "checkbox" | "multi" | "time";
  required?: boolean;
  options?: OptionName[];
  min?: number;
  max?: number;
  // Renders a number as a fixed dropdown of min..max, which rules out bad input.
  asSelect?: boolean;
  descending?: boolean;
};

export type CategoryConfig = {
  unit: "night" | "day";
  packageFields: FieldDef[];
  attributeFields: FieldDef[];
  requiredDocs: DocumentType[];
  optionalDocs: DocumentType[];
  maxPhotos: number;
  extras: ExtraKey[];
};

export const PHASE_ONE_CATEGORIES = ["STAY", "TRANSPORT", "GUIDE"] as const;
export type ActiveCategoryKey = (typeof PHASE_ONE_CATEGORIES)[number];

export const WIZARD_STEPS = 6;
export const MAX_DESCRIPTION = 1200;
export const MIN_DESCRIPTION = 120;
export const MAX_TITLE = 80;
export const MIN_TITLE = 15;
export const MAX_TAGS = 5;

const LATEST_MODEL_YEAR = new Date().getFullYear() + 1;

export const CATEGORY_CONFIG: Record<ActiveCategoryKey, CategoryConfig> = {
  STAY: {
    unit: "night",
    packageFields: [
      { name: "roomType", type: "text", required: true },
      { name: "guests", type: "number", required: true, min: 1, max: 20, asSelect: true },
      { name: "meals", type: "select", required: true, options: ["none", "breakfast", "half_board", "full_board"] },
    ],
    attributeFields: [
      { name: "propertyType", type: "select", required: true, options: ["hotel", "guest_house", "camp", "cottage"] },
      { name: "roomTypes", type: "text" },
      { name: "checkInTime", type: "time" },
      { name: "checkOutTime", type: "time" },
      {
        name: "amenities",
        type: "multi",
        options: ["wifi", "parking", "hot_water", "heating", "generator", "restaurant", "mountain_view"],
      },
    ],
    requiredDocs: ["CNIC"],
    optionalDocs: ["LICENSE"],
    maxPhotos: 8,
    extras: ["extra_bed", "airport_pickup", "early_checkin", "late_checkout", "extra_meal"],
  },
  TRANSPORT: {
    unit: "day",
    packageFields: [
      { name: "kmIncluded", type: "number", required: true, min: 1, max: 2000 },
      { name: "withDriver", type: "checkbox" },
      { name: "fuelIncluded", type: "checkbox" },
    ],
    attributeFields: [
      { name: "model", type: "text", required: true },
      { name: "seats", type: "number", required: true, min: 1, max: 30, asSelect: true },
      { name: "year", type: "number", min: 1980, max: LATEST_MODEL_YEAR, asSelect: true, descending: true },
      { name: "is4x4", type: "checkbox" },
    ],
    requiredDocs: ["CNIC", "LICENSE", "VEHICLE_PAPERS"],
    optionalDocs: [],
    maxPhotos: 5,
    extras: ["airport_pickup", "extra_fuel", "roof_carrier", "overnight_driver"],
  },
  GUIDE: {
    unit: "day",
    packageFields: [
      { name: "groupSize", type: "number", required: true, min: 1, max: 50, asSelect: true },
      { name: "hours", type: "number", required: true, min: 1, max: 24, asSelect: true },
      { name: "transportIncluded", type: "checkbox" },
    ],
    attributeFields: [
      { name: "yearsExperience", type: "number", required: true, min: 0, max: 60, asSelect: true },
      {
        name: "specialties",
        type: "multi",
        required: true,
        options: ["trekking", "culture", "mountaineering", "photography", "jeep_safari"],
      },
    ],
    requiredDocs: ["CNIC"],
    optionalDocs: ["LICENSE"],
    maxPhotos: 5,
    extras: ["porter", "camping_gear", "transport_to_trailhead", "photo_session"],
  },
};

export const LANGUAGES: OptionName[] = ["English", "Urdu", "Burushaski", "Balti", "Shina", "Wakhi"];
export const CANCELLATION_POLICIES: OptionName[] = ["flexible", "moderate", "strict"];

export function isActiveCategory(key: string): key is ActiveCategoryKey {
  return (PHASE_ONE_CATEGORIES as readonly string[]).includes(key);
}

export function configFor(key: CategoryKey): CategoryConfig {
  if (!isActiveCategory(key)) throw new Error(`Category not enabled: ${key}`);
  return CATEGORY_CONFIG[key];
}

export function numberChoices(def: FieldDef) {
  const list: number[] = [];
  for (let n = def.min ?? 0; n <= (def.max ?? 0); n++) list.push(n);
  return def.descending ? list.reverse() : list;
}

export type FieldValues = Record<string, string | number | boolean | string[]>;

const TEXT_VALUE = /^[\p{L}\p{N} ,.'()\/&+-]{2,60}$/u;
const TIME_VALUE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseFields(defs: FieldDef[], fd: FormData, prefix = "") {
  const values: FieldValues = {};
  const errors: Record<string, string> = {};
  const e = t.wizard.errors;

  for (const def of defs) {
    const key = prefix + def.name;
    if (def.type === "checkbox") {
      values[def.name] = fd.get(key) === "on";
      continue;
    }
    if (def.type === "multi") {
      const picked = fd.getAll(key).map(String);
      const kept = picked.filter((v) => def.options?.includes(v as OptionName));
      if (def.required && !kept.length) errors[key] = e.fieldRequired;
      values[def.name] = kept;
      continue;
    }
    const raw = String(fd.get(key) ?? "").trim();
    if (!raw) {
      if (def.required) errors[key] = e.fieldRequired;
      continue;
    }
    if (def.type === "number") {
      const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
      const valid =
        Number.isInteger(n) &&
        (def.min === undefined || n >= def.min) &&
        (def.max === undefined || n <= def.max);
      if (!valid) errors[key] = e.fieldNumber;
      else values[def.name] = n;
      continue;
    }
    if (def.type === "select") {
      if (!def.options?.includes(raw as OptionName)) errors[key] = e.fieldOption;
      else values[def.name] = raw;
      continue;
    }
    if (def.type === "time") {
      if (!TIME_VALUE.test(raw)) errors[key] = e.fieldTime;
      else values[def.name] = raw;
      continue;
    }
    if (!TEXT_VALUE.test(raw)) errors[key] = e.fieldText;
    else values[def.name] = raw;
  }
  return { values, errors };
}

function formatTime(value: string) {
  const match = value.match(TIME_VALUE);
  if (!match) return value;
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours < 12 ? "AM" : "PM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function displayField(def: FieldDef, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (def.type === "checkbox") return value ? t.common.yes : t.common.no;
  if (def.type === "select") return t.options[value as OptionName] ?? String(value);
  if (def.type === "time") return formatTime(String(value));
  if (def.type === "multi") {
    const list = (value as string[]).map((v) => t.options[v as OptionName] ?? v);
    return list.length ? list.join(", ") : null;
  }
  return String(value);
}

// Stays are priced per night; jeeps and guides per calendar day, inclusive.
export function billableUnits(key: ActiveCategoryKey, startDate: string, endDate: string) {
  const ms = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
  const diff = Math.round(ms / 86_400_000);
  return CATEGORY_CONFIG[key].unit === "night" ? diff : diff + 1;
}

// Upper limit on people for a package, from its own fields or the vehicle's seats.
export function peopleLimit(packageFields: FieldValues, attributes: FieldValues) {
  const limit = Number(packageFields.guests ?? packageFields.groupSize ?? attributes.seats ?? 50);
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 50) : 50;
}
