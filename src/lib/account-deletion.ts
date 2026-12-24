import type { BookingStatus, Role } from "@prisma/client";
import { isStaff } from "./permissions";
import { t } from "./strings";

// Deleting an account keeps the row, so bookings, reviews and disputes still point to
// someone, but removes what identifies the person: name, email, phone, sign-in details,
// KYC (with its files), business documents, listing photos and files, and the photos and
// PDFs they sent in chat. Everyone else then sees "Deleted user".
export const DELETED_NAME = "Deleted user";

// What the person types to confirm, on the website and in the app.
export const CONFIRM_WORD = "DELETE";

// Bookings still under way. Someone is counting on these, so they are finished or
// cancelled first.
export const ACTIVE_BOOKING: BookingStatus[] = ["REQUESTED", "CONFIRMED", "DISPUTED"];

export type DeletionState = {
  role: Role;
  deleted: boolean;
  // Bookings the person made that are still under way.
  activeTrips: number;
  // As a vendor, bookings of their listings that are still under way.
  activeVendorBookings: number;
};

// Why the account cannot be deleted yet, or null when it can.
export function deletionBlocker(state: DeletionState): string | null {
  const d = t.account.deletion;
  if (state.deleted) return d.alreadyDeleted;
  // Staff accounts are taken back by an admin, so the admin area is never left without one.
  if (isStaff(state.role)) return d.staff;
  if (state.activeTrips > 0) return d.activeTrips(state.activeTrips);
  if (state.activeVendorBookings > 0) return d.activeVendorBookings(state.activeVendorBookings);
  return null;
}

export function confirmationOk(typed: string) {
  return typed.trim().toUpperCase() === CONFIRM_WORD;
}

type FileRef = { url?: unknown; key?: unknown };

function strings(list: unknown, field: "url" | "key"): string[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((item: unknown) => {
    if (typeof item === "string") return field === "url" ? [item] : [];
    const value = item && typeof item === "object" ? (item as FileRef)[field] : undefined;
    return typeof value === "string" && value ? [value] : [];
  });
}

// Every file that goes with the account: private keys (KYC, business documents, chat
// attachments) and public URLs (listing photos and PDFs).
export function filesToRemove(input: {
  kycKeys: string[];
  vendorDocKeys: string[];
  listings: { photos: unknown; files: unknown }[];
  messageAttachments: unknown[];
}) {
  const privateKeys = [...input.kycKeys, ...input.vendorDocKeys, ...input.messageAttachments.flatMap((a) => strings(a, "key"))];
  const publicUrls = input.listings.flatMap((l) => [...strings(l.photos, "url"), ...strings(l.files, "url")]);
  return { privateKeys: [...new Set(privateKeys)], publicUrls: [...new Set(publicUrls)] };
}
