import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { after } from "next/server";
import { prisma } from "./db";
import { todayInPakistan } from "./format";

async function isBot() {
  const agent = (await headers()).get("user-agent") ?? "";
  return /bot|crawl|spider|slurp|preview/i.test(agent);
}

// Raw SQL so a view counter does not change the listing's updatedAt. Runs after
// the response is sent, so counting never slows the page.
export async function recordImpressions(ids: string[]) {
  if (!ids.length || (await isBot())) return;
  const day = todayInPakistan();
  after(() =>
    prisma.$transaction([
      prisma.$executeRaw(Prisma.sql`UPDATE "Listing" SET impressions = impressions + 1 WHERE id = ANY(${ids}::text[])`),
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "ListingDailyStat" ("listingId", "day", "impressions")
        SELECT unnest(${ids}::text[]), ${day}::date, 1
        ON CONFLICT ("listingId", "day") DO UPDATE SET "impressions" = "ListingDailyStat"."impressions" + 1`),
    ]),
  );
}

export async function recordClick(id: string) {
  if (await isBot()) return;
  const day = todayInPakistan();
  after(() =>
    prisma.$transaction([
      prisma.$executeRaw(Prisma.sql`UPDATE "Listing" SET clicks = clicks + 1 WHERE id = ${id}`),
      prisma.$executeRaw(Prisma.sql`
        INSERT INTO "ListingDailyStat" ("listingId", "day", "clicks")
        VALUES (${id}, ${day}::date, 1)
        ON CONFLICT ("listingId", "day") DO UPDATE SET "clicks" = "ListingDailyStat"."clicks" + 1`),
    ]),
  );
}
