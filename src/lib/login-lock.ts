// When wrong passwords lock a sign-in. Counted per account AND per visitor address, so
// someone who knows your email cannot lock you out from their own computer: only their
// address is paused. A much higher account-wide limit still stops guessing spread over
// many addresses; that one locks the account everywhere, until the owner resets the
// password or an admin unlocks it.
export const MAX_FAILED_LOGINS = 5; // from one address, per LOCK_MINUTES
export const LOCK_MINUTES = 15;
export const ACCOUNT_MAX_FAILED = 50; // from all addresses together, per ACCOUNT_WINDOW_MINUTES
export const ACCOUNT_WINDOW_MINUTES = 60;
export const ACCOUNT_LOCK_MINUTES = 60;

export type LockLevel = "none" | "address" | "account";

// After a wrong password: `fromAddress` and `fromAll` are the counts including this one.
export function lockAfterFailure(fromAddress: number, fromAll: number): LockLevel {
  if (fromAll >= ACCOUNT_MAX_FAILED) return "account";
  if (fromAddress >= MAX_FAILED_LOGINS) return "address";
  return "none";
}

// The counter keys. The password-change time is part of the address key, so resetting
// the password ends an address lock straight away.
export function addressKey(userId: string, ip: string, passwordChangedAt: Date | null) {
  return `login-fail:${userId}:${ip}:${passwordChangedAt?.getTime() ?? 0}`;
}

export function accountKey(userId: string, passwordChangedAt: Date | null) {
  return `login-fail-all:${userId}:${passwordChangedAt?.getTime() ?? 0}`;
}
