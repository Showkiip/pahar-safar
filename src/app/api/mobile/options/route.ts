import { prisma } from "@/lib/db";
import { todayInPakistan } from "@/lib/format";
import { ok, signedIn } from "@/lib/mobile-api";
import { getActiveCategories } from "@/lib/queries";
import { t } from "@/lib/strings";
import {
  MAX_OPEN_REQUESTS,
  MAX_PEOPLE,
  MAX_TOUR_DAYS,
  MAX_TOUR_PLACES,
  NOTE_MIN,
  REQUEST_NOTE_MAX,
  STAY_LEVELS,
  TOUR_SERVICES,
} from "@/lib/trip-requests";

// Choices for the "post a request" form.
export const GET = signedIn(async (user) => {
  const [categories, cities, openRequests] = await Promise.all([
    getActiveCategories(),
    prisma.location.findMany({
      where: { type: "CITY" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, parent: { select: { name: true } } },
    }),
    prisma.tripRequest.count({ where: { touristId: user.id, status: "OPEN", expiresAt: { gt: new Date() } } }),
  ]);
  return ok({
    categories: categories.map((c) => ({ id: c.id, key: c.key, name: t.categories[c.key].name })),
    cities: cities.map((c) => ({ id: c.id, name: c.name, region: c.parent?.name ?? null })),
    tourServices: TOUR_SERVICES.map((key) => ({ key, name: t.requests.serviceNames[key] })),
    stayLevels: STAY_LEVELS.map((key) => ({ key, name: t.requests.stayLevels[key] })),
    limits: { maxOpen: MAX_OPEN_REQUESTS, maxPeople: MAX_PEOPLE, maxPlaces: MAX_TOUR_PLACES, maxTourDays: MAX_TOUR_DAYS, noteMin: NOTE_MIN, noteMax: REQUEST_NOTE_MAX },
    // How many of this tourist's requests are taking offers, so the app can say when the limit is reached.
    openRequests,
    today: todayInPakistan(),
    phone: user.phone ?? "",
  });
});
