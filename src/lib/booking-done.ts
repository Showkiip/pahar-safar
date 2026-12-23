// Finishing a trip takes both sides: the vendor says the trip is done, then the
// traveller confirms it. If the traveller does not answer, it completes on its own
// AUTO_COMPLETE_DAYS later. The traveller may also confirm without waiting for the vendor.
import { toDateString } from "./format";

export const AUTO_COMPLETE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function tripEnded(endDate: Date, today: string) {
  return toDateString(endDate) <= today;
}

// When a booking the vendor marked done completes without the traveller.
export function autoCompleteAt(vendorDoneAt: Date) {
  return new Date(vendorDoneAt.getTime() + AUTO_COMPLETE_DAYS * DAY_MS);
}

// Bookings marked done before this moment complete on their own.
export function autoCompleteCutoff(now: Date) {
  return new Date(now.getTime() - AUTO_COMPLETE_DAYS * DAY_MS);
}

type DoneState = { status: string; endDate: Date; vendorDoneAt: Date | null };

// The vendor can say "tour done" once, after the last day of a confirmed booking.
export function vendorCanMarkDone(b: DoneState, today: string) {
  return b.status === "CONFIRMED" && !b.vendorDoneAt && tripEnded(b.endDate, today);
}

// The traveller confirms a confirmed booking once its last day has come.
export function travellerCanConfirm(b: DoneState, today: string) {
  return b.status === "CONFIRMED" && tripEnded(b.endDate, today);
}

// The traveller may cancel a booking until the vendor says the trip is done. After that
// the trip has taken place: the traveller confirms it or reports a problem, and staff
// decide on a cancellation, so a cancel cannot skip the review of a disputed trip.
export function travellerCanCancel(b: { status: string; vendorDoneAt: Date | null }) {
  return (b.status === "REQUESTED" || b.status === "CONFIRMED") && b.vendorDoneAt === null;
}

// A trip the vendor marked done completes on its own once the wait is over, unless
// the traveller already confirmed it (it is then COMPLETED), it was cancelled, or the
// traveller reported a problem (it is then DISPUTED and staff decide).
export function shouldAutoComplete(b: { status: string; vendorDoneAt: Date | null }, now = new Date()) {
  return b.status === "CONFIRMED" && b.vendorDoneAt !== null && b.vendorDoneAt <= autoCompleteCutoff(now);
}

export const REVIEW_TEXT_MIN = 10;
export const REVIEW_TEXT_MAX = 2000;

// Who may review: the booking's traveller, once the trip is completed, once per booking.
export function reviewBlock(
  b: { touristId: string; status: string; hasReview: boolean } | null,
  userId: string,
): "notCompleted" | "alreadyReviewed" | null {
  if (!b || b.touristId !== userId || b.status !== "COMPLETED") return "notCompleted";
  if (b.hasReview) return "alreadyReviewed";
  return null;
}

// A rating from 1 to 5 stars and a short text.
export function reviewFieldErrors(rating: number, text: string) {
  const errors: { rating?: true; text?: true } = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = true;
  if (text.trim().length < REVIEW_TEXT_MIN) errors.text = true;
  return errors;
}
