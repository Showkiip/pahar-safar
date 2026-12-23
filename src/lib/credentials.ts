import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { normalizeIdentifier } from "./format";

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

// Compared against when the account does not exist, so a wrong email takes as long as
// a wrong password and response times do not reveal who is registered.
const DUMMY_HASH = "$2b$12$bf76heSwGt9bv9g3KZP4cebEonaKo8revM2Lm/YEN7VuRNe1QyynG";

export type LoginResult =
  | { ok: true; user: { id: string; name: string; email: string | null; role: import("@prisma/client").Role } }
  | { ok: false; reason: "invalid" | "locked" | "suspended" };

// Checks an email or phone and password, for the website and the mobile app. Wrong
// passwords count towards a lock. "locked" and "suspended" are only reported to
// someone who knows the password, or after their own wrong tries caused the lock,
// so they do not reveal which accounts exist.
export async function checkCredentials(identifier: string, rawPassword: string): Promise<LoginResult> {
  const where = normalizeIdentifier(identifier);
  const password = rawPassword.slice(0, 200);
  if (!where || !password) return { ok: false, reason: "invalid" };
  const user = await prisma.user.findUnique({ where: "email" in where ? { email: where.email } : { phone: where.phone } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user) return { ok: false, reason: "invalid" };
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false, reason: "locked" };
  if (user.suspendedAt) return { ok: false, reason: ok ? "suspended" : "invalid" };

  if (!ok) {
    const failed = user.failedLogins + 1;
    const locks = failed >= MAX_FAILED_LOGINS;
    await prisma.user.update({
      where: { id: user.id },
      data: locks ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } : { failedLogins: failed },
    });
    return { ok: false, reason: locks ? "locked" : "invalid" };
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  return { ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}
