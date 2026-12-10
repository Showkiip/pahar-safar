import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "./db";

// Keys are stored hashed: always 64 characters, and no email addresses in the table.
function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

// Fixed-window counters kept in the database, so limits hold across server processes
// and restarts. Returns true while the key is within its limit.
export async function rateLimit(rawKey: string, limit: number, windowSeconds: number) {
  const key = hashKey(rawKey);
  const now = new Date();
  if (Math.random() < 0.01) await pruneRateLimits();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  // One statement, so two requests at once cannot both read a stale count. A window that
  // has ended starts again at 1.
  await prisma.$executeRaw`
    INSERT INTO \`RateLimit\` (\`key\`, count, resetAt) VALUES (${key}, 1, ${resetAt})
    ON DUPLICATE KEY UPDATE
      count = IF(resetAt <= ${now}, 1, count + 1),
      resetAt = IF(resetAt <= ${now}, ${resetAt}, resetAt)`;
  const row = await prisma.rateLimit.findUnique({ where: { key } });
  return !row || row.count <= limit;
}

export async function clearRateLimit(rawKey: string) {
  await prisma.rateLimit.deleteMany({ where: { key: hashKey(rawKey) } });
}

// Hostinger and most hosts put the visitor's address first in X-Forwarded-For.
export async function clientIp() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || h.get("x-real-ip") || "unknown").slice(0, 64);
}

// Old rows are harmless but are removed now and then to keep the table small.
export async function pruneRateLimits() {
  await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date(Date.now() - 86_400_000) } } });
}
