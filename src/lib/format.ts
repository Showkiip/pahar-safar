import { t } from "./strings";

export function formatPrice(amount: number) {
  return `Rs ${amount.toLocaleString("en-US")}`;
}

export function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function todayInPakistan() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export function toDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Reads a YYYY-MM-DD form value, rejecting rollovers such as 2027-02-31.
export function parseDateInput(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "");
  if (!DATE.test(text)) return null;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && toDateString(parsed) === text ? text : null;
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// Accepts 03001234567, 3001234567, 923001234567 and +92 300 1234567.
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, "").replace(/^\+/, "");
  const match = digits.match(/^(?:92|0)?(3\d{9})$/);
  return match ? `+92${match[1]}` : null;
}

export function normalizeIdentifier(input: string): { email: string } | { phone: string } | null {
  const value = input.trim();
  if (value.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? { email: value.toLowerCase() } : null;
  }
  const phone = normalizePhone(value);
  return phone ? { phone } : null;
}

export function safeCallback(url: unknown, fallback = "/") {
  if (typeof url !== "string" || !url.startsWith("/") || url.startsWith("//") || url.includes("\\")) return fallback;
  return url;
}

// "35 minutes", "2 hours", "3 days".
export function durationLabel(mins: number) {
  if (mins < 60) return t.duration.minutes(Math.max(1, Math.round(mins)));
  if (mins < 1440) return t.duration.hours(Math.round(mins / 60));
  return t.duration.days(Math.round(mins / 1440));
}
