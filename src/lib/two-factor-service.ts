// Two-step sign-in for staff: an authenticator-app code, or one of 10 backup codes.
// Required for every admin and moderator (see getCurrentUser in session.ts).
import QRCode from "qrcode";
import { prisma } from "./db";
import { countHit, currentCount } from "./rate-limit";
import { open, seal } from "./secret-box";
import {
  base32Encode,
  hashBackupCode,
  looksLikeBackupCode,
  newBackupCodes,
  newTotpKey,
  otpauthUrl,
  verifyTotp,
} from "./totp";

// Wrong codes allowed before a pause: per account and address (15 minutes), and for the
// account overall (an hour).
const CODE_TRIES_PER_ADDRESS = 5;
const CODE_TRIES_PER_ACCOUNT = 20;

export type CodeCheck = "ok" | "wrong" | "tooMany";

// The key to type in, in groups of four so it is easy to read.
export function groupedKey(key: Buffer) {
  return base32Encode(key).match(/.{1,4}/g)!.join(" ");
}

// Starts (or continues) setting up: a key that is not active until a code proves the
// phone has it. Returns what the setup page shows.
export async function setupDetails(user: { id: string; email: string | null; phone: string | null; totpSecret: string | null; totpEnabledAt: Date | null }) {
  if (user.totpEnabledAt) return null;
  let key: Buffer;
  if (user.totpSecret) {
    key = open(user.totpSecret);
  } else {
    key = newTotpKey();
    // Only if no other tab started setting up at the same moment.
    const { count } = await prisma.user.updateMany({ where: { id: user.id, totpSecret: null, totpEnabledAt: null }, data: { totpSecret: seal(key) } });
    if (count !== 1) {
      const fresh = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { totpSecret: true } });
      key = open(fresh.totpSecret!);
    }
  }
  const url = otpauthUrl(user.email ?? user.phone ?? user.id, key);
  return { keyText: groupedKey(key), qrDataUrl: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
}

// Turns two-step sign-in on once the first code is right. Every session, including this
// one, ends: the next sign-in asks for a code, so no session is left that skipped it.
// Returns the 10 backup codes, shown once.
export async function confirmSetup(userId: string, code: string, ip: string): Promise<{ codes: string[] } | { error: CodeCheck }> {
  if (!(await codeTriesRemain(userId, ip))) return { error: "tooMany" };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { totpSecret: true, totpEnabledAt: true } });
  if (!user?.totpSecret || user.totpEnabledAt) return { error: "wrong" };
  const step = verifyTotp(open(user.totpSecret), code, Date.now(), null);
  if (step === null) return { error: await countWrong(userId, ip) };

  const codes = newBackupCodes();
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { totpEnabledAt: now, totpLastStep: step, sessionsRevokedAt: now } }),
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.backupCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hashBackupCode(c) })) }),
  ]);
  await prisma.mobileSession.deleteMany({ where: { userId } });
  return { codes };
}

// The second step of signing in, and the check before making new backup codes.
// An app code works once (its step is saved); a backup code is used up.
export async function checkCode(userId: string, rawCode: string, ip: string): Promise<CodeCheck> {
  if (!(await codeTriesRemain(userId, ip))) return "tooMany";
  const result = await matchCode(userId, rawCode);
  return result === "ok" ? "ok" : countWrong(userId, ip);
}

async function matchCode(userId: string, rawCode: string): Promise<"ok" | "wrong"> {
  if (looksLikeBackupCode(rawCode)) {
    const { count } = await prisma.backupCode.updateMany({
      where: { userId, codeHash: hashBackupCode(rawCode), usedAt: null },
      data: { usedAt: new Date() },
    });
    return count === 1 ? "ok" : "wrong";
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { totpSecret: true, totpEnabledAt: true, totpLastStep: true } });
  if (!user?.totpSecret || !user.totpEnabledAt) return "wrong";
  const step = verifyTotp(open(user.totpSecret), rawCode, Date.now(), user.totpLastStep);
  if (step === null) return "wrong";
  // Saves the step only if no request used this code (or a newer one) at the same moment.
  const { count } = await prisma.user.updateMany({
    where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  return count === 1 ? "ok" : "wrong";
}

// False once wrong codes have paused this account (from this address, or overall).
export async function codeTriesRemain(userId: string, ip: string) {
  return (
    (await currentCount(`2fa:${userId}:${ip}`)) < CODE_TRIES_PER_ADDRESS &&
    (await currentCount(`2fa-all:${userId}`)) < CODE_TRIES_PER_ACCOUNT
  );
}

// Only wrong codes count, so signing in several times in a row is never paused.
async function countWrong(userId: string, ip: string): Promise<CodeCheck> {
  const fromAddress = await countHit(`2fa:${userId}:${ip}`, 15 * 60);
  const fromAll = await countHit(`2fa-all:${userId}`, 60 * 60);
  return fromAddress >= CODE_TRIES_PER_ADDRESS || fromAll >= CODE_TRIES_PER_ACCOUNT ? "tooMany" : "wrong";
}

// New backup codes replace all old ones. Needs a current code.
export async function replaceBackupCodes(userId: string, code: string, ip: string): Promise<{ codes: string[] } | { error: CodeCheck }> {
  const check = await checkCode(userId, code, ip);
  if (check !== "ok") return { error: check };
  const codes = newBackupCodes();
  await prisma.$transaction([
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.backupCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hashBackupCode(c) })) }),
  ]);
  return { codes };
}

export function backupCodesLeft(userId: string) {
  return prisma.backupCode.count({ where: { userId, usedAt: null } });
}

// For a lost phone: an admin (or the recovery script) clears it. The person sets it up
// again at their next sign-in, and every session they have ends now.
export async function resetTwoFactor(userId: string) {
  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, sessionsRevokedAt: now } }),
    prisma.backupCode.deleteMany({ where: { userId } }),
    prisma.mobileSession.deleteMany({ where: { userId } }),
  ]);
}
