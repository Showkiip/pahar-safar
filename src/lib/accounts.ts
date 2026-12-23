import type { AccountKind, IdType, KycDocType, MemberRole, ProviderType, VerificationStatus } from "@prisma/client";
import { t } from "./strings";

// Pure rules for account types, identity checks and team links, kept free of the
// database so they can be unit tested.

export const PROVIDER_TYPES: Record<AccountKind, ProviderType[]> = {
  COMPANY: ["HOTEL", "TRAVEL_AGENCY", "TOUR_OPERATOR", "TRANSPORT"],
  INDIVIDUAL: ["GUIDE", "DRIVER", "TOUR_OPERATOR"],
};

export const MEMBER_ROLES: MemberRole[] = ["GUIDE", "DRIVER", "TOUR_OPERATOR", "STAFF"];

// Limits that keep one account from flooding others with requests.
export const MAX_MEMBERS = 200;
export const MAX_COMPANIES = 20;

export const MIN_AGE = 18;

// The sign-up form sends one value, such as "COMPANY:HOTEL".
export function parseAccountType(value: unknown): { kind: AccountKind; providerType: ProviderType } | null {
  const [kind, type] = String(value ?? "").split(":");
  if (kind !== "COMPANY" && kind !== "INDIVIDUAL") return null;
  const providerType = PROVIDER_TYPES[kind].find((p) => p === type);
  return providerType ? { kind, providerType } : null;
}

export function accountTypeValues() {
  return (["COMPANY", "INDIVIDUAL"] as const).flatMap((kind) => PROVIDER_TYPES[kind].map((type) => ({ kind, type, value: `${kind}:${type}` })));
}

export function providerLabel(kind: AccountKind, providerType: ProviderType | null) {
  return (providerType && t.accounts.types[`${kind}:${providerType}`]) || t.accounts.kinds[kind];
}

export function isMemberRole(value: unknown): value is MemberRole {
  return MEMBER_ROLES.includes(value as MemberRole);
}

// Accepts 12345-1234567-1, spaces or plain digits. Returns the 13 digits.
export function normalizeCnic(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  return /^\d{13}$/.test(digits) ? digits : null;
}

export function formatCnic(digits: string) {
  return /^\d{13}$/.test(digits) ? `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}` : digits;
}

export function normalizePassport(input: string): string | null {
  const value = input.replace(/\s/g, "").toUpperCase();
  return /^[A-Z0-9]{6,12}$/.test(value) ? value : null;
}

export function normalizeIdNumber(idType: IdType, input: string) {
  return idType === "CNIC" ? normalizeCnic(input) : normalizePassport(input);
}

export function formatIdNumber(idType: IdType, value: string) {
  return idType === "CNIC" ? formatCnic(value) : value;
}

// Registration, NTN and licence numbers: letters, digits and simple separators.
export function normalizeRegistration(input: string): string | null {
  const value = input.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9 /.-]{2,29}$/.test(value) ? value : null;
}

// Whole years between a date of birth and today, both as YYYY-MM-DD strings.
export function ageOn(dateOfBirth: string, today: string) {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

// A CNIC has a back side; a passport only needs its photo page.
export function kycDocs(idType: IdType, kind: AccountKind | null): { type: KycDocType; required: boolean }[] {
  const docs: { type: KycDocType; required: boolean }[] = [{ type: "ID_FRONT", required: true }];
  if (idType === "CNIC") docs.push({ type: "ID_BACK", required: true });
  docs.push({ type: "SELFIE", required: true });
  if (kind === "COMPANY") {
    docs.push({ type: "BUSINESS_REGISTRATION", required: true }, { type: "TOURISM_LICENSE", required: false });
  }
  return docs;
}

export type KycState = VerificationStatus;

export function kycState(kyc: { status: VerificationStatus } | null | undefined): KycState {
  return kyc?.status ?? "UNSUBMITTED";
}

// Booking and posting trip requests need the identity check to be submitted. Waiting
// for an admin is allowed, so travellers are not blocked by the review queue; a
// rejected check blocks until it is fixed.
export function canTransact(state: KycState) {
  return state === "PENDING" || state === "APPROVED";
}

// What someone must do before booking, posting a trip request or (for "email") sending
// their identity check: confirm their email first, then submit the identity check.
export function nextStep(user: { emailVerifiedAt: Date | null; kyc: { status: VerificationStatus } | null }): "email" | "kyc" | null {
  if (!user.emailVerifiedAt) return "email";
  if (!canTransact(kycState(user.kyc))) return "kyc";
  return null;
}

// Only people who did not send a request can answer it.
export function canRespond(membership: { status: MembershipStatusLike; requestedBy: "COMPANY" | "MEMBER" }, side: "COMPANY" | "MEMBER") {
  return membership.status === "PENDING" && membership.requestedBy !== side;
}

type MembershipStatusLike = "PENDING" | "ACTIVE" | "ENDED";
