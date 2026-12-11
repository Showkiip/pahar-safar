import { z } from "zod";

const faqSchema = z.object({ question: z.string(), answer: z.string() });
const requirementSchema = z.object({
  text: z.string(),
  type: z.enum(["TEXT", "CHOICE"]),
  options: z.array(z.string()),
  required: z.boolean(),
});
const answerSchema = z.object({ question: z.string(), answer: z.string() });
const chargeSchema = z.enum(["BOOKING", "UNIT"]);
const extraSchema = z.object({
  key: z.string(),
  label: z.string().optional(),
  price: z.number(),
  charge: chargeSchema,
});
const rawExtraSchema = extraSchema.extend({ price: z.string() });
const bookedExtraSchema = z.object({ label: z.string(), amount: z.number() });

export type Faq = z.infer<typeof faqSchema>;
export type Requirement = z.infer<typeof requirementSchema>;
export type BookingAnswer = z.infer<typeof answerSchema>;
export type Extra = z.infer<typeof extraSchema>;
export type BookedExtra = z.infer<typeof bookedExtraSchema>;

function read<T>(schema: z.ZodType<T>, value: unknown): T[] {
  const parsed = z.array(schema).safeParse(value);
  return parsed.success ? parsed.data : [];
}

export const asFaqs = (value: unknown) => read(faqSchema, value);
export const asRequirements = (value: unknown) => read(requirementSchema, value);
export const asAnswers = (value: unknown) => read(answerSchema, value);
export const asExtras = (value: unknown) => read(extraSchema, value);
export const asRawExtras = (value: unknown) => read(rawExtraSchema, value);
export const asBookedExtras = (value: unknown) => read(bookedExtraSchema, value);

export function extraAmount(extra: Extra, units: number) {
  return extra.charge === "UNIT" ? extra.price * units : extra.price;
}

export function parseJsonField(raw: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(raw ?? "[]"));
  } catch {
    return [];
  }
}

const listingFileSchema = z.object({ url: z.string(), name: z.string(), size: z.number() });
export type ListingFile = z.infer<typeof listingFileSchema>;
export const asListingFiles = (value: unknown) => read(listingFileSchema, value);

// Keeps a readable file name for the download link, without anything that could
// break a page or a header.
export function pdfName(raw: string) {
  const base = raw.replace(/\.pdf$/i, "").replace(/[^\p{L}\p{N} ._()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `${base || "document"}.pdf`;
}
