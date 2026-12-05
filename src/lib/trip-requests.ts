// Rules for trip requests and vendor offers, shared by the server actions, the pages
// and the tests. Kept free of database code so it can be tested directly.

export const MAX_OPEN_REQUESTS = 3;
export const MAX_OFFERS_PER_REQUEST = 8;
export const REQUEST_OPEN_HOURS = 72;
export const MAX_PEOPLE = 50;
export const MIN_PRICE = 500;
export const MAX_PRICE = 5_000_000;
export const NOTE_MIN = 10;
export const REQUEST_NOTE_MAX = 1000;
export const OFFER_NOTE_MAX = 600;

const HOUR = 3_600_000;
// Pakistan has no daylight saving, so midnight there is always 19:00 UTC the day before.
const PAKISTAN_OFFSET_HOURS = 5;

// Midnight at the start of the trip's first day, Pakistan time.
export function tripStartsAt(startDate: Date | string): Date {
  const day = typeof startDate === "string" ? startDate : startDate.toISOString().slice(0, 10);
  return new Date(new Date(`${day}T00:00:00Z`).getTime() - PAKISTAN_OFFSET_HOURS * HOUR);
}

// A request stops taking offers after REQUEST_OPEN_HOURS, or when the trip day starts,
// whichever comes first, so vendors never offer on a trip that has already begun.
export function requestExpiry(startDate: string, now: Date): Date {
  return new Date(Math.min(now.getTime() + REQUEST_OPEN_HOURS * HOUR, tripStartsAt(startDate).getTime()));
}

export function acceptsOffers(request: { status: string; expiresAt: Date }, now: Date) {
  return request.status === "OPEN" && request.expiresAt.getTime() > now.getTime();
}

// The tourist can still accept an offer after new offers stop, until the trip starts,
// so an offer sent near the deadline is not lost.
export function canAcceptOffers(request: { status: string; startDate: Date }, now: Date) {
  return request.status === "OPEN" && tripStartsAt(request.startDate).getTime() > now.getTime();
}

export type RequestState = "OPEN" | "EXPIRED" | "BOOKED" | "CLOSED";

export function requestState(request: { status: string; expiresAt: Date }, now: Date): RequestState {
  if (request.status === "BOOKED" || request.status === "CLOSED") return request.status;
  return acceptsOffers(request, now) ? "OPEN" : "EXPIRED";
}

const PK_MOBILE = /(?:\+?\s*92|\b0)[\s-]*3\d{2}[\s-]*\d{3}[\s-]*\d{4}\b/;
const LONG_NUMBER = /\d{10,}/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const CHAT_LINK = /\b(?:wa\.me|chat\.whatsapp\.com|t\.me)\//i;

// Offers must not carry phone numbers, emails or chat links: contact details are
// shared once the tourist accepts, which keeps the booking and the review on the site.
export function hasContactDetails(text: string) {
  return PK_MOBILE.test(text) || LONG_NUMBER.test(text) || EMAIL.test(text) || CHAT_LINK.test(text);
}

export function parseWholeNumber(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").trim().replace(/,/g, "");
  if (!/^\d{1,9}$/.test(text)) return null;
  return Number(text);
}

// Shown next to a budget so tourists and vendors can see if it is realistic.
// Uses starting prices of live listings in the same category and city.
export function typicalRange(prices: number[], units: number): { low: number; high: number } | null {
  const sorted = prices.filter((p) => p > 0).sort((a, b) => a - b);
  if (sorted.length < 2 || units < 1) return null;
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))];
  return { low: at(0.25) * units, high: at(0.75) * units };
}
