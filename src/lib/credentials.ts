import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { normalizeIdentifier } from "./format";
import {
  ACCOUNT_LOCK_MINUTES,
  ACCOUNT_WINDOW_MINUTES,
  accountKey,
  addressKey,
  LOCK_MINUTES,
  lockAfterFailure,
  MAX_FAILED_LOGINS,
  type LockLevel,
} from "./login-lock";
import { linkTo, sendMail } from "./mail";
import { isStaff } from "./permissions";
import { clearRateLimit, countHit, currentCount, rateLimit } from "./rate-limit";
import { t } from "./strings";
import { checkCode, codeTriesRemain } from "./two-factor-service";

export { LOCK_MINUTES, MAX_FAILED_LOGINS } from "./login-lock";

// Compared against when the account does not exist, so a wrong email takes as long as
// a wrong password and response times do not reveal who is registered.
const DUMMY_HASH = "$2b$12$bf76heSwGt9bv9g3KZP4cebEonaKo8revM2Lm/YEN7VuRNe1QyynG";

export type LoginResult =
  | { ok: true; user: { id: string; name: string; email: string | null; role: import("@prisma/client").Role }; mfa: boolean }
  // needCode: the password is right and this staff account needs its authenticator code.
  | { ok: false; reason: "invalid" | "locked" | "suspended" | "needCode" | "badCode" | "tooManyCodes" };

type LockState = { id: string; lockedUntil: Date | null; passwordChangedAt: Date | null };

// Whether this account can sign in from this address right now.
async function isLocked(user: LockState, ip: string) {
  if (user.lockedUntil && user.lockedUntil > new Date()) return true;
  return (await currentCount(addressKey(user.id, ip, user.passwordChangedAt))) >= MAX_FAILED_LOGINS;
}

// For the sign-in page, before signing in: true when the password is right and this
// account must type an authenticator code too, so the page can ask for it. Checks the
// password only for staff with two-step sign-in, so other sign-ins are not slowed down.
export async function needsCodeStep(identifier: string, rawPassword: string, ip: string) {
  const where = normalizeIdentifier(identifier);
  if (!where) return false;
  const user = await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone } });
  if (!user || !isStaff(user.role) || !user.totpEnabledAt || user.suspendedAt || (await isLocked(user, ip))) return false;
  return bcrypt.compare(rawPassword.slice(0, 200), user.passwordHash);
}

// For the sign-in page, after a wrong authenticator code: whether to say "try again" or
// "too many wrong codes".
export async function codeTriesLeft(identifier: string, ip: string) {
  const where = normalizeIdentifier(identifier);
  const user = where ? await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone }, select: { id: true } }) : null;
  return user ? codeTriesRemain(user.id, ip) : true;
}

// For the sign-in page, after a failed sign-in: say "locked" instead of "wrong password".
export async function loginLockedFor(identifier: string, ip: string) {
  const where = normalizeIdentifier(identifier);
  if (!where) return false;
  const user = await prisma.user.findUnique({
    where: "email" in where ? { email: where.email } : { phone: where.phone },
    select: { id: true, lockedUntil: true, passwordChangedAt: true },
  });
  return user ? isLocked(user, ip) : false;
}

// Checks an email or phone and password, for the website and the mobile app. Wrong
// passwords count towards a lock, per account and address (see login-lock.ts).
// "locked" and "suspended" are only reported to someone who knows the password, or after
// their own wrong tries caused the lock, so they do not reveal which accounts exist.
// Staff with two-step sign-in also need `code`: an authenticator code or a backup code.
export async function checkCredentials(identifier: string, rawPassword: string, ip: string, code = ""): Promise<LoginResult> {
  const where = normalizeIdentifier(identifier);
  const password = rawPassword.slice(0, 200);
  if (!where || !password) return { ok: false, reason: "invalid" };
  const user = await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  // A deleted account has no email or phone left, so this is only a safety net.
  if (!user || user.deletedAt) return { ok: false, reason: "invalid" };
  if (await isLocked(user, ip)) return { ok: false, reason: "locked" };
  if (user.suspendedAt) return { ok: false, reason: ok ? "suspended" : "invalid" };

  if (!ok) {
    const fromAddress = await countHit(addressKey(user.id, ip, user.passwordChangedAt), LOCK_MINUTES * 60);
    const fromAll = await countHit(accountKey(user.id, user.passwordChangedAt), ACCOUNT_WINDOW_MINUTES * 60);
    const level = lockAfterFailure(fromAddress, fromAll);
    if (level === "account") {
      await prisma.user.update({ where: { id: user.id }, data: { lockedUntil: new Date(Date.now() + ACCOUNT_LOCK_MINUTES * 60_000) } });
    }
    if (level !== "none") await tellOwner(user, level, ip);
    return { ok: false, reason: level === "none" ? "invalid" : "locked" };
  }
  await clearRateLimit(addressKey(user.id, ip, user.passwordChangedAt));

  // Staff who set up two-step sign-in need a code as well. Staff who have not yet get
  // in, but with no staff powers until they set it up (see getCurrentUser).
  const mfa = isStaff(user.role) && user.totpEnabledAt !== null;
  if (mfa) {
    if (!code.trim()) return { ok: false, reason: "needCode" };
    const check = await checkCode(user.id, code, ip);
    if (check !== "ok") return { ok: false, reason: check === "tooMany" ? "tooManyCodes" : "badCode" };
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lastLoginAt: new Date() } });
  return { ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role }, mfa };
}

// Emails the owner that their account was locked, at most once an hour for each kind of
// lock (one address, or the whole account), so guessing from
// many addresses cannot flood their inbox. A mail problem never breaks the sign-in check.
async function tellOwner(user: { id: string; name: string; email: string | null }, level: LockLevel, ip: string) {
  if (!user.email || !(await rateLimit(`lock-mail:${level}:${user.id}`, 1, 60 * 60))) return;
  const m = t.auth.lockEmail;
  const minutes = level === "account" ? ACCOUNT_LOCK_MINUTES : LOCK_MINUTES;
  try {
    await sendMail(user.email, m.subject, m.body(user.name, level === "account", ip, minutes, linkTo("/forgot-password")));
  } catch (error) {
    console.error("Could not send the account-locked email", error);
  }
}
