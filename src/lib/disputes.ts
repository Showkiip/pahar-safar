// Reporting a problem: after the vendor marks a trip done, the traveller can say it did
// not go as agreed instead of confirming it. The booking goes to DISPUTED, never
// completes on its own, and staff resolve it as completed or cancelled with a note.
import { shouldAutoComplete } from "./booking-done";

export const DISPUTE_REASON_MIN = 20;
export const DISPUTE_REASON_MAX = 500;
export const RESOLUTION_NOTE_MIN = 10;
export const RESOLUTION_NOTE_MAX = 500;

export type DisputeOutcome = "COMPLETED" | "CANCELLED";

// Only a trip the vendor marked done, and only until it has completed. Once the 7 days
// are over the trip is due to complete, so it is too late to report.
export function canReportProblem(b: { status: string; vendorDoneAt: Date | null }, now = new Date()) {
  return b.status === "CONFIRMED" && b.vendorDoneAt !== null && !shouldAutoComplete(b, now);
}

export function reportReasonError(reason: string) {
  const length = reason.trim().length;
  return length < DISPUTE_REASON_MIN || length > DISPUTE_REASON_MAX;
}

export function resolutionNoteError(note: string) {
  const length = note.trim().length;
  return length < RESOLUTION_NOTE_MIN || length > RESOLUTION_NOTE_MAX;
}

export function parseOutcome(value: unknown): DisputeOutcome | null {
  return value === "COMPLETED" || value === "CANCELLED" ? value : null;
}

// Staff can resolve a dispute once, while the booking is still in dispute.
export function canResolve(d: { outcome: string | null; bookingStatus: string }) {
  return d.outcome === null && d.bookingStatus === "DISPUTED";
}

// What resolving does to the booking. A cancelled trip records Pahar Safar as the one
// who cancelled it, with the note as the reason both sides see.
export function bookingAfterResolution(outcome: DisputeOutcome, note: string, now = new Date()) {
  return outcome === "COMPLETED"
    ? { status: "COMPLETED" as const }
    : { status: "CANCELLED" as const, cancelledBy: "ADMIN" as const, cancelReason: note, cancelledAt: now };
}
