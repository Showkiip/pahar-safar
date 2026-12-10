import type { AuthTokenType } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

export const TOKEN_TTL_MINUTES: Record<AuthTokenType, number> = {
  VERIFY_EMAIL: 24 * 60,
  RESET_PASSWORD: 30,
};

export function hashToken(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

// Issues a new link and cancels older unused ones of the same type, so only the latest works.
export async function issueToken(userId: string, type: AuthTokenType) {
  const raw = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.authToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.authToken.create({
      data: { userId, type, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + TOKEN_TTL_MINUTES[type] * 60_000) },
    }),
  ]);
  return raw;
}

// Looks a link up without using it, to decide whether to show the form.
export async function peekToken(raw: string, type: AuthTokenType) {
  if (!/^[\w-]{20,100}$/.test(raw)) return null;
  const token = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.type !== type || token.usedAt || token.expiresAt <= new Date()) return null;
  return token;
}

// Marks a link used. The conditional update means two requests with the same link
// cannot both succeed. Returns the user id, or null when the link is not valid.
export async function consumeToken(raw: string, type: AuthTokenType) {
  const token = await peekToken(raw, type);
  if (!token) return null;
  const { count } = await prisma.authToken.updateMany({
    where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  return count ? token.userId : null;
}
