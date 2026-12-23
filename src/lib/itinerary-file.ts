import { createHmac, timingSafeEqual } from "node:crypto";

// A vendor's PDF day-by-day plan, kept in the private file area.
export type StoredItinerary = { key: string; name: string; size: number };

export function asStoredItinerary(value: unknown): StoredItinerary | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return typeof v.key === "string" && typeof v.name === "string" && typeof v.size === "number"
    ? { key: v.key, name: v.name, size: v.size }
    : null;
}

export function itineraryPath(offerId: string) {
  return `/api/offers/${offerId}/itinerary`;
}

// The app opens the PDF in the phone's browser, which has no sign-in, so it gets a link
// signed for one person that stops working after an hour.
const LINK_SECONDS = 3600;

function signature(offerId: string, userId: string, expires: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`itinerary:${offerId}:${userId}:${expires}`).digest("base64url");
}

export function signedItineraryPath(offerId: string, userId: string, now = Date.now()) {
  const expires = Math.floor(now / 1000) + LINK_SECONDS;
  const params = new URLSearchParams({ u: userId, e: String(expires), s: signature(offerId, userId, expires) });
  return `${itineraryPath(offerId)}?${params}`;
}

// The user id a signed link was made for, or null when it is wrong or out of date.
export function signedItineraryUser(offerId: string, params: URLSearchParams, now = Date.now()) {
  const userId = params.get("u");
  const expires = Number(params.get("e"));
  const given = params.get("s");
  if (!userId || !given || !Number.isFinite(expires) || expires * 1000 < now) return null;
  const expected = Buffer.from(signature(offerId, userId, expires));
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? userId : null;
}
