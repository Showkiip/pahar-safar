import { t } from "./strings";

export const RANGES = [7, 30, 90, 365] as const;
export type Range = (typeof RANGES)[number];

export function parseRange(value: string | undefined): Range {
  return RANGES.find((r) => String(r) === value) ?? 30;
}

const PAKISTAN_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" });

export const pakistanDay = (date: Date) => PAKISTAN_DAY.format(date);

const toUtc = (day: string) => new Date(`${day}T00:00:00Z`);

export function addDays(day: string, n: number) {
  return new Date(toUtc(day).getTime() + n * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

function firstOfMonth(day: string, monthsBack: number) {
  const date = toUtc(day);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - monthsBack, 1)).toISOString().slice(0, 10);
}

const shortDay = (day: string) => toUtc(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export type Bucket = { key: string; label: string; tip: string };

export type Period = {
  start: string;
  prevStart: string;
  today: string;
  buckets: Bucket[];
  keyOf: (day: string) => string;
};

// Daily bars up to 30 days, weekly at 90, monthly at 12 months.
export function buildPeriod(range: Range, today: string): Period {
  if (range === 365) {
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const first = firstOfMonth(today, 11 - i);
      const date = toUtc(first);
      return {
        key: first.slice(0, 7),
        label: date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }),
        tip: date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
      };
    });
    return { start: firstOfMonth(today, 11), prevStart: firstOfMonth(today, 23), today, buckets, keyOf: (day) => day.slice(0, 7) };
  }

  const start = addDays(today, -(range - 1));
  const prevStart = addDays(start, -range);

  if (range === 90) {
    const count = Math.ceil(range / 7);
    const buckets = Array.from({ length: count }, (_, i) => {
      const age = count - 1 - i;
      const first = addDays(today, -(age * 7 + 6));
      const shown = first < start ? start : first;
      return { key: `w${age}`, label: shortDay(shown), tip: t.analytics.weekOf(shortDay(shown)) };
    });
    return { start, prevStart, today, buckets, keyOf: (day) => `w${Math.floor(daysBetween(day, today) / 7)}` };
  }

  const buckets = Array.from({ length: range }, (_, i) => {
    const day = addDays(start, i);
    return { key: day, label: shortDay(day), tip: shortDay(day) };
  });
  return { start, prevStart, today, buckets, keyOf: (day) => day };
}

export function niceMax(value: number) {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 5, 10]) {
    if (step * power >= value) return step * power;
  }
  return 10 * power;
}

// A scale whose midpoint is also a whole number, since a chart of counts should never tick at 0.5.
export function niceCountMax(value: number) {
  if (value <= 2) return 2;
  const top = niceMax(value);
  return top % 2 === 0 ? top : top + 1;
}

export function percentChange(current: number, previous: number) {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}

export function percent(part: number, whole: number) {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

export function compact(value: number) {
  if (value >= 1_000_000) return `${+(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${+(value / 1_000).toFixed(1)}k`;
  return String(value);
}
