import { randomBytes } from "node:crypto";
import { prisma } from "./db";
import { hashToken } from "./tokens";

// Sign-ins from the mobile app last 60 days and renew while the app is used.
export const MOBILE_SESSION_DAYS = 60;
const DAY = 86_400_000;

export async function startMobileSession(userId: string) {
  const raw = randomBytes(32).toString("base64url");
  await prisma.mobileSession.create({
    data: { userId, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + MOBILE_SESSION_DAYS * DAY) },
  });
  return raw;
}

function bearer(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([\w-]{20,100})$/.exec(header);
  return match ? match[1] : null;
}

// The signed-in person for an API call from the app, with the same checks as the
// website: a suspended account, a password change or "sign out of all devices" ends it.
export async function mobileUser(request: Request) {
  const raw = bearer(request);
  if (!raw) return null;
  const session = await prisma.mobileSession.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: { include: { vendor: true, kyc: { select: { status: true, note: true } } } } },
  });
  const now = Date.now();
  if (!session || session.expiresAt.getTime() <= now) return null;
  const { user } = session;
  if (user.suspendedAt || user.deletedAt) return null;
  const validAfter = Math.max(user.passwordChangedAt?.getTime() ?? 0, user.sessionsRevokedAt?.getTime() ?? 0);
  if (session.createdAt.getTime() < validAfter) return null;
  // Renew at most once a day, so most calls do not write.
  if (now - session.lastUsedAt.getTime() > DAY) {
    await prisma.mobileSession.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date(now), expiresAt: new Date(now + MOBILE_SESSION_DAYS * DAY) },
    });
  }
  return user;
}

export async function endMobileSession(request: Request) {
  const raw = bearer(request);
  if (raw) await prisma.mobileSession.deleteMany({ where: { tokenHash: hashToken(raw) } });
}
