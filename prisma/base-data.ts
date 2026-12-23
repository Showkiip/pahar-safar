import type { Category, CategoryKey, PrismaClient } from "@prisma/client";

// Data every site needs, sample or real: the services and the places. Safe to run
// again, because each row is matched on its unique key and only created if missing.

export const BASE = "pakistan/gilgit-baltistan";

const CATEGORIES: [CategoryKey, string, boolean][] = [
  ["STAY", "hotels", true],
  ["TRANSPORT", "jeeps", true],
  ["GUIDE", "guides", true],
  ["TOUR_PACKAGE", "tour-packages", false],
  ["ACTIVITY", "activities", false],
];

const LOCATIONS: Record<string, string[]> = {
  Hunza: ["Karimabad", "Aliabad", "Passu", "Gulmit"],
  Skardu: ["Skardu Town", "Upper Kachura", "Shigar"],
  "Fairy Meadows": ["Tato", "Beyal Camp"],
  Astore: ["Astore Town", "Rama Meadows", "Rattu"],
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function ensureBaseData(prisma: PrismaClient) {
  const categories = {} as Record<CategoryKey, Category>;
  for (const [key, s, active] of CATEGORIES) {
    categories[key] = await prisma.category.upsert({ where: { key }, update: {}, create: { key, slug: s, active } });
  }

  const place = (type: "COUNTRY" | "REGION" | "CITY" | "AREA", name: string, path: string, parentId?: string) =>
    prisma.location.upsert({ where: { path }, update: {}, create: { type, name, slug: slug(name), path, parentId } });

  const country = await place("COUNTRY", "Pakistan", "pakistan");
  const region = await place("REGION", "Gilgit-Baltistan", BASE, country.id);
  const locationIds: Record<string, string> = {};
  for (const [cityName, areas] of Object.entries(LOCATIONS)) {
    const cityPath = `${BASE}/${slug(cityName)}`;
    const city = await place("CITY", cityName, cityPath, region.id);
    locationIds[cityPath] = city.id;
    for (const areaName of areas) {
      const areaPath = `${cityPath}/${slug(areaName)}`;
      locationIds[areaPath] = (await place("AREA", areaName, areaPath, city.id)).id;
    }
  }
  return { categories, locationIds };
}
