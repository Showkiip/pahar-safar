import { PrismaClient } from "@prisma/client";

// MySQL has no list columns, so tags, photos and languages are stored as JSON arrays.
// This turns them back into string[] on every read, so the rest of the code can treat
// them as plain lists. Writes accept string[] as they are.
function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function createClient() {
  return new PrismaClient().$extends({
    result: {
      listing: {
        tags: { needs: { tags: true }, compute: (l) => strings(l.tags) },
        photos: { needs: { photos: true }, compute: (l) => strings(l.photos) },
        languages: { needs: { languages: true }, compute: (l) => strings(l.languages) },
      },
    },
  });
}

export type Db = ReturnType<typeof createClient>;
// The client handed to a $transaction callback.
export type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];

const globalForPrisma = globalThis as unknown as { prisma?: Db };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
