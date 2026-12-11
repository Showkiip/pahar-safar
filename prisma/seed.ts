import { PrismaClient, type CategoryKey, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { qualifiesTopRated, rankScore } from "../src/lib/ranking";
import { BASE, ensureBaseData } from "./base-data";
import { seedBlog } from "./seed-blog";

// Sample data for development. It wipes every table, so it refuses to touch
// anything but a local database.
const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  throw new Error("Seed only runs against a local development database.");
}

const prisma = new PrismaClient();
const STORAGE = path.resolve(process.env.STORAGE_DIR ?? "./storage");
const PASSWORD = "password123";

function random(seed: number) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

// Plain mountain illustrations that stand in for real photos.
function scene(seed: number, hue: number) {
  const rnd = random(seed * 7919 + 13);
  const ridge = (base: number, amp: number) => {
    const points = ["0,600"];
    for (let x = 0; x <= 800; x += 80) points.push(`${x},${Math.round(base - rnd() * amp)}`);
    points.push("800,600");
    return points.join(" ");
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,78%)"/><stop offset="1" stop-color="hsl(${hue + 25},60%,92%)"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#s)"/>
<circle cx="${Math.round(120 + rnd() * 560)}" cy="${Math.round(70 + rnd() * 70)}" r="34" fill="#fff" fill-opacity="0.75"/>
<polygon points="${ridge(330, 170)}" fill="hsl(${hue},18%,62%)"/>
<polygon points="${ridge(430, 130)}" fill="hsl(${hue},22%,42%)"/>
<polygon points="${ridge(530, 80)}" fill="hsl(${hue},28%,26%)"/>
</svg>`;
}

type Tier = { name: string; price: number; details: string; fields: Prisma.InputJsonValue };
type Sample = {
  vendor: string;
  category: CategoryKey;
  location: string;
  title: string;
  description: string;
  tags: string[];
  attributes: Prisma.InputJsonValue;
  languages: string[];
  cancellationPolicy: string;
  basic: Tier;
  standard?: Tier;
  premium?: Tier;
  ratings: number[];
};


const VENDORS = [
  { key: "ridgeline", name: "Ridgeline Stays Hunza", owner: "Sample Owner One", responseMins: 35, kind: "COMPANY", type: "HOTEL" },
  { key: "indus", name: "Indus Bank Lodges", owner: "Sample Owner Two", responseMins: 120, kind: "COMPANY", type: "HOTEL" },
  { key: "meadow", name: "Meadow Camp Co.", owner: "Sample Owner Three", responseMins: 240, kind: "COMPANY", type: "HOTEL" },
  { key: "k4x4", name: "Karakoram 4x4", owner: "Sample Owner Four", responseMins: 20, kind: "COMPANY", type: "TRANSPORT" },
  { key: "tato", name: "Tato Road Jeeps", owner: "Sample Owner Five", responseMins: 90, kind: "INDIVIDUAL", type: "DRIVER" },
  { key: "astore", name: "Astore Valley Transport", owner: "Sample Owner Six", responseMins: 400, kind: "COMPANY", type: "TRANSPORT" },
  { key: "heritage", name: "Hunza Heritage Walks", owner: "Sample Owner Seven", responseMins: 45, kind: "INDIVIDUAL", type: "GUIDE" },
  { key: "baltoro", name: "Baltoro Trail Guides", owner: "Sample Owner Eight", responseMins: 60, kind: "COMPANY", type: "TOUR_OPERATOR" },
  { key: "nanga", name: "Nanga Base Trekkers", owner: "Sample Owner Nine", responseMins: 180, kind: "INDIVIDUAL", type: "GUIDE" },
] as const;

// Sample identity details. The numbers are made up and follow only the format.
let sampleIdCounter = 0;
function sampleKyc(legalName: string, company?: string): Prisma.KycCreateWithoutUserInput {
  sampleIdCounter++;
  return {
    status: "APPROVED",
    legalName,
    idType: "CNIC",
    idNumber: `7150${String(sampleIdCounter).padStart(9, "0")}`,
    nationality: "Pakistan",
    dateOfBirth: new Date(`19${80 + (sampleIdCounter % 15)}-0${1 + (sampleIdCounter % 9)}-15T00:00:00Z`),
    reviewedAt: new Date(),
    ...(company && {
      businessLegalName: `${company} (Pvt) Ltd`,
      registrationNumber: `SAMPLE-${1000 + sampleIdCounter}`,
      businessAddress: "Main Bazaar, Gilgit-Baltistan",
    }),
  };
}

const stay = (roomType: string, guests: number, meals: string) => ({ roomType, guests, meals });
const jeep = (kmIncluded: number, withDriver: boolean, fuelIncluded: boolean) => ({ kmIncluded, withDriver, fuelIncluded });
const guide = (groupSize: number, hours: number, transportIncluded: boolean) => ({ groupSize, hours, transportIncluded });

const SAMPLES: Sample[] = [
  {
    vendor: "ridgeline", category: "STAY", location: `${BASE}/hunza/karimabad`,
    title: "Stone guest house with Ultar Peak views in Karimabad",
    description: "A family-run stone guest house a short walk from the Karimabad bazaar. Rooms face the valley, breakfast is served on the terrace, and the owners can arrange local trips.",
    tags: ["family", "valley view", "karimabad"],
    attributes: { propertyType: "guest_house", roomTypes: "Double, Family", checkInTime: "14:00", checkOutTime: "11:00", amenities: ["wifi", "hot_water", "parking", "mountain_view"] },
    languages: ["English", "Urdu", "Burushaski"], cancellationPolicy: "moderate",
    basic: { name: "Standard double", price: 9000, details: "Double room with attached bath and hot water.", fields: stay("Double", 2, "breakfast") },
    standard: { name: "Valley view double", price: 13000, details: "Top-floor double room with a private balcony.", fields: stay("Double with balcony", 2, "breakfast") },
    premium: { name: "Family suite", price: 21000, details: "Two connected rooms for families, with dinner included.", fields: stay("Family suite", 5, "half_board") },
    ratings: [5, 5, 5, 5, 4, 5, 5],
  },
  {
    vendor: "ridgeline", category: "STAY", location: `${BASE}/hunza/passu`,
    title: "Quiet riverside cottages facing the Passu Cones",
    description: "Small wooden cottages beside the Hunza River with direct views of the Passu Cones. A calm base for the suspension bridge walk and Borith Lake day trips.",
    tags: ["cottage", "passu cones", "quiet"],
    attributes: { propertyType: "cottage", roomTypes: "Cottage", checkInTime: "13:00", checkOutTime: "11:00", amenities: ["parking", "hot_water", "heating", "mountain_view"] },
    languages: ["English", "Urdu", "Wakhi"], cancellationPolicy: "flexible",
    basic: { name: "Twin cottage", price: 11000, details: "Wooden cottage with twin beds and a heater.", fields: stay("Twin cottage", 2, "none") },
    standard: { name: "Cottage with meals", price: 16000, details: "Twin cottage with breakfast and dinner.", fields: stay("Twin cottage", 2, "half_board") },
    ratings: [5, 4, 5, 4],
  },
  {
    vendor: "indus", category: "STAY", location: `${BASE}/skardu/upper-kachura`,
    title: "Lakeside lodge rooms near Upper Kachura",
    description: "Comfortable lodge rooms a few minutes from Upper Kachura Lake. The kitchen serves Balti and Pakistani meals, and backup power runs through the evening.",
    tags: ["lake", "skardu", "lodge"],
    attributes: { propertyType: "hotel", roomTypes: "Deluxe, Executive", checkInTime: "14:00", checkOutTime: "12:00", amenities: ["wifi", "parking", "restaurant", "generator", "hot_water"] },
    languages: ["English", "Urdu", "Balti"], cancellationPolicy: "moderate",
    basic: { name: "Deluxe room", price: 14000, details: "Deluxe room with attached bath.", fields: stay("Deluxe", 2, "breakfast") },
    standard: { name: "Lake-facing room", price: 19000, details: "Upper-floor room facing the lake.", fields: stay("Lake-facing", 2, "breakfast") },
    premium: { name: "Executive suite", price: 30000, details: "Large suite with sitting area and all meals.", fields: stay("Executive suite", 3, "full_board") },
    ratings: [4, 5, 4, 4, 5, 4],
  },
  {
    vendor: "meadow", category: "STAY", location: `${BASE}/fairy-meadows/beyal-camp`,
    title: "Log cabins at Beyal Camp below Nanga Parbat",
    description: "Simple log cabins at Beyal Camp, a good overnight stop on the way to Nanga Parbat base camp. Solar lighting, warm blankets and home-cooked meals.",
    tags: ["cabin", "nanga parbat", "trek"],
    attributes: { propertyType: "camp", roomTypes: "Log cabin, Tent", amenities: ["generator", "restaurant", "mountain_view"] },
    languages: ["Urdu", "Shina"], cancellationPolicy: "strict",
    basic: { name: "Camp tent", price: 5000, details: "Two-person tent with mattresses and blankets.", fields: stay("Tent", 2, "none") },
    standard: { name: "Log cabin", price: 10000, details: "Private log cabin with breakfast and dinner.", fields: stay("Log cabin", 3, "half_board") },
    ratings: [5, 4, 4],
  },
  {
    vendor: "meadow", category: "STAY", location: `${BASE}/astore/rama-meadows`,
    title: "Family huts on the edge of Rama Meadows",
    description: "Basic but warm huts next to the pine forest at Rama Meadows, with a short walk to the lake trail. Best from June to September.",
    tags: ["huts", "rama", "family"],
    attributes: { propertyType: "cottage", roomTypes: "Family hut", amenities: ["parking", "mountain_view"] },
    languages: ["Urdu", "Shina"], cancellationPolicy: "moderate",
    basic: { name: "Family hut", price: 8000, details: "Hut for up to four guests with blankets.", fields: stay("Family hut", 4, "none") },
    ratings: [],
  },
  {
    vendor: "k4x4", category: "TRANSPORT", location: `${BASE}/hunza`,
    title: "Toyota Prado with driver for Hunza and Khunjerab",
    description: "Well-kept Prado with an experienced Karakoram Highway driver. Popular for Attabad Lake, Passu and the Khunjerab Pass day trip.",
    tags: ["prado", "khunjerab", "kkh"],
    attributes: { model: "Toyota Prado", seats: 6, year: 2016, is4x4: true },
    languages: ["English", "Urdu", "Burushaski"], cancellationPolicy: "moderate",
    basic: { name: "Hunza local", price: 16000, details: "Local sightseeing within central Hunza.", fields: jeep(80, true, false) },
    standard: { name: "Attabad and Passu", price: 22000, details: "Full day along the highway to Passu.", fields: jeep(160, true, true) },
    premium: { name: "Khunjerab day trip", price: 32000, details: "Early start to Khunjerab Pass and back.", fields: jeep(380, true, true) },
    ratings: [5, 5, 5, 5, 5, 4],
  },
  {
    vendor: "k4x4", category: "TRANSPORT", location: `${BASE}/skardu`,
    title: "Land Cruiser jeep to Deosai Plains from Skardu",
    description: "Open-season Deosai crossing in a high-clearance Land Cruiser. The driver knows the seasonal streams and the stops at Sheosar Lake.",
    tags: ["deosai", "land cruiser", "skardu"],
    attributes: { model: "Toyota Land Cruiser", seats: 7, year: 2008, is4x4: true },
    languages: ["Urdu", "Balti"], cancellationPolicy: "moderate",
    basic: { name: "Deosai day trip", price: 24000, details: "Skardu to Sheosar Lake and back.", fields: jeep(200, true, false) },
    standard: { name: "Deosai with fuel", price: 30000, details: "Same route with fuel included.", fields: jeep(200, true, true) },
    ratings: [5, 5, 4, 5, 5],
  },
  {
    vendor: "tato", category: "TRANSPORT", location: `${BASE}/fairy-meadows`,
    title: "Raikot Bridge to Tato jeep transfer for Fairy Meadows",
    description: "Shared or private jeep on the narrow Raikot to Tato track, the only road toward Fairy Meadows. Experienced local drivers only.",
    tags: ["raikot", "tato", "transfer"],
    attributes: { model: "Toyota Hilux Jeep", seats: 5, year: 2004, is4x4: true },
    languages: ["Urdu", "Shina"], cancellationPolicy: "flexible",
    basic: { name: "One-way transfer", price: 9000, details: "Private one-way jeep from Raikot to Tato.", fields: jeep(16, true, true) },
    standard: { name: "Return transfer", price: 16000, details: "Return trip on your chosen dates.", fields: jeep(32, true, true) },
    ratings: [4, 5, 4, 4],
  },
  {
    vendor: "astore", category: "TRANSPORT", location: `${BASE}/astore`,
    title: "Astore Valley jeep hire to Rama and Rattu",
    description: "Dependable jeep hire from Astore town to Rama Meadows and Rattu. A good way to reach the valley side roads.",
    tags: ["astore", "rama", "rattu"],
    attributes: { model: "Suzuki Potohar", seats: 5, year: 2003, is4x4: true },
    languages: ["Urdu", "Shina"], cancellationPolicy: "moderate",
    basic: { name: "Rama day hire", price: 10000, details: "Astore town to Rama Meadows and back.", fields: jeep(50, true, false) },
    ratings: [4],
  },
  {
    vendor: "heritage", category: "GUIDE", location: `${BASE}/hunza/karimabad`,
    title: "Local culture guide for Baltit and Altit in Hunza",
    description: "Half-day and full-day walks through Baltit, Altit and the old villages, with stories of the Hunza state and local food stops.",
    tags: ["culture", "baltit", "altit"],
    attributes: { yearsExperience: 9, specialties: ["culture", "photography"] },
    languages: ["English", "Urdu", "Burushaski"], cancellationPolicy: "flexible",
    basic: { name: "Half-day walk", price: 5000, details: "Baltit and old Karimabad on foot.", fields: guide(6, 4, false) },
    standard: { name: "Full-day heritage", price: 9000, details: "Baltit, Altit and village lunch.", fields: guide(6, 8, false) },
    ratings: [5, 5, 5, 5, 5, 5],
  },
  {
    vendor: "baltoro", category: "GUIDE", location: `${BASE}/skardu`,
    title: "Trekking guide for Skardu, Shigar and Baltoro routes",
    description: "Licensed high-altitude guide for treks around Skardu and Shigar, and longer Baltoro expeditions by arrangement.",
    tags: ["trekking", "baltoro", "shigar"],
    attributes: { yearsExperience: 14, specialties: ["trekking", "mountaineering"] },
    languages: ["English", "Urdu", "Balti"], cancellationPolicy: "strict",
    basic: { name: "Day trek", price: 8000, details: "Guided day hike near Skardu.", fields: guide(8, 8, false) },
    standard: { name: "Shigar day trek", price: 12000, details: "Day trek with transport from Skardu.", fields: guide(8, 9, true) },
    premium: { name: "Expedition day rate", price: 18000, details: "Daily rate for multi-day trekking.", fields: guide(10, 12, false) },
    ratings: [5, 5, 4, 5],
  },
  {
    vendor: "nanga", category: "GUIDE", location: `${BASE}/fairy-meadows`,
    title: "Guide for Fairy Meadows and Nanga Parbat base camp",
    description: "Guided walk from Tato to Fairy Meadows and on to Nanga Parbat base camp, paced for first-time trekkers.",
    tags: ["base camp", "nanga parbat", "fairy meadows"],
    attributes: { yearsExperience: 7, specialties: ["trekking", "photography"] },
    languages: ["Urdu", "Shina", "English"], cancellationPolicy: "moderate",
    basic: { name: "Fairy Meadows walk", price: 6000, details: "Guided walk from Tato to Fairy Meadows.", fields: guide(6, 6, false) },
    standard: { name: "Base camp day", price: 10000, details: "Fairy Meadows to base camp and back.", fields: guide(6, 10, false) },
    ratings: [],
  },
];

const FAQS: Partial<Record<CategoryKey, Prisma.InputJsonValue>> = {
  STAY: [
    { question: "Is hot water available all day?", answer: "Hot water is available in the morning and evening." },
    { question: "Can you arrange local trips?", answer: "Yes, ask us when you arrive and we will help you plan." },
  ],
  TRANSPORT: [
    { question: "Is the driver's food and stay included?", answer: "The driver arranges these on day trips. Multi-day trips are agreed before confirming." },
  ],
  GUIDE: [
    { question: "How fit do I need to be?", answer: "Tell us your experience and we will suggest a route and pace that suits you." },
  ],
};

const REQUIREMENTS: Partial<Record<CategoryKey, Prisma.InputJsonValue>> = {
  STAY: [{ text: "What time do you expect to arrive?", type: "TEXT", options: [], required: false }],
  TRANSPORT: [{ text: "Where should we pick you up?", type: "TEXT", options: [], required: true }],
  GUIDE: [{ text: "What is your trekking experience?", type: "CHOICE", options: ["Beginner", "Some experience", "Experienced"], required: true }],
};

const EXTRAS: Partial<Record<CategoryKey, Prisma.InputJsonValue>> = {
  STAY: [
    { key: "extra_bed", price: 2000, charge: "UNIT" },
    { key: "airport_pickup", price: 3500, charge: "BOOKING" },
  ],
  TRANSPORT: [{ key: "overnight_driver", price: 3000, charge: "UNIT" }],
  GUIDE: [{ key: "porter", price: 4000, charge: "UNIT" }],
};

const REVIEW_TEXT: Record<number, string[]> = {
  5: ["Everything was exactly as described and the host was very helpful.", "Excellent from start to finish. We would book again.", "Very good communication, on time and well organised."],
  4: ["Good value overall, with a few small delays along the way.", "A solid experience and friendly people. Roads were rough but that is expected."],
};


const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Sample history ends a few weeks before today, so analytics has recent data.
const todayUtc = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
const day = (n: number) => new Date(todayUtc + (n - 85) * 86_400_000);

async function main() {
  await prisma.post.deleteMany();
  await prisma.review.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.tripRequest.deleteMany();
  await prisma.package.deleteMany();
  await prisma.vendorDocument.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.kyc.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();
  await prisma.location.deleteMany();
  await prisma.category.deleteMany();
  await prisma.rateLimit.deleteMany();

  await mkdir(path.join(STORAGE, "public/seed"), { recursive: true });
  await mkdir(path.join(STORAGE, "private"), { recursive: true });

  const { categories, locationIds } = await ensureBaseData(prisma);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  await prisma.user.create({ data: { name: "Site Admin", email: "admin@paharsafar.test", passwordHash, role: "ADMIN" } });
  // A moderator works the review queues but cannot see analytics, users or the blog.
  await prisma.user.create({ data: { name: "Mona Moderator", email: "moderator@paharsafar.test", passwordHash, role: "MODERATOR" } });
  // Sana has not verified yet and Hira is waiting for review, so both states can be tried.
  const tourists = [];
  for (const name of ["Ayesha", "Bilal", "Sana", "Omar", "Hira", "Danish", "Mariam"]) {
    const kyc = name === "Sana" ? undefined : { ...sampleKyc(`${name} Sample`), ...(name === "Hira" && { status: "PENDING" as const, reviewedAt: null }) };
    tourists.push(
      await prisma.user.create({
        data: { name: `${name} Sample`, email: `${name.toLowerCase()}@paharsafar.test`, passwordHash, ...(kyc && { kyc: { create: kyc } }) },
      }),
    );
  }

  const vendorIds: Record<string, { id: string; responseMins: number }> = {};
  for (const [i, v] of VENDORS.entries()) {
    const user = await prisma.user.create({
      data: {
        name: v.owner,
        email: `${v.key}@paharsafar.test`,
        passwordHash,
        role: "VENDOR",
        kyc: { create: sampleKyc(v.owner, v.kind === "COMPANY" ? v.name : undefined) },
      },
    });
    const vendor = await prisma.vendor.create({
      data: {
        userId: user.id,
        displayName: v.name,
        kind: v.kind,
        providerType: v.type,
        phone: `+92300000${String(1000 + i)}`,
        verificationStatus: "APPROVED",
        level: "VERIFIED",
        payoutMethod: "JAZZCASH",
        payoutAccount: `0300000${String(1000 + i)}`,
      },
    });
    vendorIds[v.key] = { id: vendor.id, responseMins: v.responseMins };
  }

  const vendorStats = new Map<string, { sum: number; n: number }>();
  const liveListings: { id: string; packageId: string; price: number }[] = [];

  for (const [index, sample] of SAMPLES.entries()) {
    const listingSlug = slug(sample.title).slice(0, 70);
    const hue = sample.category === "STAY" ? 200 : sample.category === "TRANSPORT" ? 30 : 150;
    const photos: string[] = [];
    for (let p = 0; p < 3; p++) {
      const file = `${listingSlug}-${p + 1}.svg`;
      await writeFile(path.join(STORAGE, "public/seed", file), scene(index * 10 + p + 1, hue + index * 6));
      photos.push(`/uploads/seed/${file}`);
    }

    const vendor = vendorIds[sample.vendor];
    const tiers = [
      ["BASIC", sample.basic],
      ["STANDARD", sample.standard],
      ["PREMIUM", sample.premium],
    ].filter((entry): entry is ["BASIC" | "STANDARD" | "PREMIUM", Tier] => Boolean(entry[1]));

    const ratingAvg = sample.ratings.length ? sample.ratings.reduce((a, b) => a + b, 0) / sample.ratings.length : 0;
    const listing = await prisma.listing.create({
      data: {
        slug: listingSlug,
        vendorId: vendor.id,
        categoryId: categories[sample.category].id,
        locationId: locationIds[sample.location],
        title: sample.title,
        description: sample.description,
        tags: sample.tags,
        photos,
        attributes: sample.attributes,
        languages: sample.languages,
        cancellationPolicy: sample.cancellationPolicy,
        status: "LIVE",
        draftStep: 6,
        faqs: FAQS[sample.category] ?? [],
        requirements: REQUIREMENTS[sample.category] ?? [],
        extras: EXTRAS[sample.category] ?? [],
        startingPrice: Math.min(...tiers.map(([, p]) => p.price)),
        ratingAvg,
        reviewCount: sample.ratings.length,
        rankScore: rankScore({ ratingAvg, reviewCount: sample.ratings.length, avgResponseMins: vendor.responseMins, cancellationRate: 0 }),
        packages: { create: tiers.map(([tier, p]) => ({ tier, ...p })) },
      },
      include: { packages: true },
    });

    const pkg = listing.packages.find((p) => p.tier === "BASIC")!;
    liveListings.push({ id: listing.id, packageId: pkg.id, price: pkg.price });

    // Sample daily views for the last 120 days.
    const rnd = random(index * 101 + 7);
    const dailyStats = Array.from({ length: 120 }, (_, d) => {
      const impressions = Math.round(15 + rnd() * 60);
      return { listingId: listing.id, day: new Date(todayUtc - d * 86_400_000), impressions, clicks: Math.round(impressions * (0.05 + rnd() * 0.1)) };
    });
    await prisma.listingDailyStat.createMany({ data: dailyStats });
    await prisma.listing.update({
      where: { id: listing.id },
      data: { impressions: dailyStats.reduce((s, x) => s + x.impressions, 0), clicks: dailyStats.reduce((s, x) => s + x.clicks, 0) },
    });
    for (const [r, rating] of sample.ratings.entries()) {
      const start = day(index * 3 + r * 5);
      const created = new Date(start.getTime() - 14 * 86_400_000);
      const responded = new Date(created.getTime() + vendor.responseMins * 60_000);
      const pool = REVIEW_TEXT[rating] ?? REVIEW_TEXT[4];
      await prisma.booking.create({
        data: {
          touristId: tourists[(index + r) % tourists.length].id,
          listingId: listing.id,
          packageId: pkg.id,
          startDate: start,
          endDate: new Date(start.getTime() + 2 * 86_400_000),
          people: 2,
          contactPhone: "+923000000000",
          unitPrice: pkg.price,
          units: 2,
          totalPrice: pkg.price * 2,
          status: "COMPLETED",
          createdAt: created,
          respondedAt: responded,
          confirmedAt: responded,
          review: {
            create: {
              listingId: listing.id,
              authorId: tourists[(index + r) % tourists.length].id,
              rating,
              text: pool[(index + r) % pool.length],
              createdAt: new Date(start.getTime() + 3 * 86_400_000),
            },
          },
        },
      });
    }

    const stats = vendorStats.get(vendor.id) ?? { sum: 0, n: 0 };
    stats.sum += sample.ratings.reduce((a, b) => a + b, 0);
    stats.n += sample.ratings.length;
    vendorStats.set(vendor.id, stats);
  }

  for (const v of VENDORS) {
    const { id, responseMins } = vendorIds[v.key];
    const stats = vendorStats.get(id) ?? { sum: 0, n: 0 };
    const top = qualifiesTopRated(stats.n ? stats.sum / stats.n : 0, stats.n, 0);
    await prisma.vendor.update({ where: { id }, data: { avgResponseMins: responseMins, level: top ? "TOP_RATED" : "VERIFIED" } });
  }

  // Recent activity in every state, for the dashboards.
  const rnd = random(4242);
  for (let n = 0; n < 40; n++) {
    const listing = liveListings[n % liveListings.length];
    const ageDays = Math.floor(rnd() * 34);
    const created = new Date(todayUtc - ageDays * 86_400_000 + 3_600_000);
    const responded = new Date(created.getTime() + 2 * 3_600_000);
    const roll = rnd();
    const state = ageDays < 3 ? "REQUESTED" : roll < 0.72 ? "CONFIRMED" : roll < 0.86 ? "DECLINED" : "TOURIST_CANCELLED";
    const start = new Date(todayUtc + (7 + Math.floor(rnd() * 40)) * 86_400_000);
    await prisma.booking.create({
      data: {
        touristId: tourists[n % tourists.length].id,
        listingId: listing.id,
        packageId: listing.packageId,
        startDate: start,
        endDate: new Date(start.getTime() + 2 * 86_400_000),
        people: 2,
        contactPhone: "+923000000000",
        unitPrice: listing.price,
        units: 2,
        totalPrice: listing.price * 2,
        createdAt: created,
        status: state === "REQUESTED" ? "REQUESTED" : state === "CONFIRMED" ? "CONFIRMED" : "CANCELLED",
        cancelledBy: state === "DECLINED" ? "VENDOR" : state === "TOURIST_CANCELLED" ? "TOURIST" : null,
        respondedAt: state === "CONFIRMED" || state === "DECLINED" ? responded : null,
        confirmedAt: state === "CONFIRMED" ? responded : null,
      },
    });
  }

  // Two open trip requests: one already holding offers, one waiting for its first, so the
  // tourist and vendor bidding pages both have something to show. Offers must come from
  // a live listing in the request's city and category, as on the real site.
  const live = await prisma.listing.findMany({
    where: { status: "LIVE" },
    orderBy: { createdAt: "asc" },
    select: { id: true, vendorId: true, categoryId: true, startingPrice: true, location: { select: { path: true } } },
  });
  const groups = new Map<string, Map<string, (typeof live)[number]>>();
  for (const listing of live) {
    const key = `${listing.categoryId}|${listing.location.path.split("/").slice(0, 3).join("/")}`;
    const byVendor = groups.get(key) ?? new Map();
    if (!byVendor.has(listing.vendorId)) byVendor.set(listing.vendorId, listing);
    groups.set(key, byVendor);
  }
  const ranked = [...groups].sort((a, b) => b[1].size - a[1].size);
  const requestNotes = [
    "Family of three arriving by road in the afternoon. We would like a quiet place with hot water and a mountain view, and breakfast if possible.",
    "Two friends on a photography trip. Early starts each day, so flexible timing matters more than anything else.",
  ];
  const offerNotes = [
    "Everything included for your dates, with breakfast each morning. Early check-in is possible for a small extra charge.",
    "Our best rate for your group, with a terrace facing the peaks. Free pickup from the main bazaar.",
    "Includes all taxes. We can adjust the plan around the weather on the day.",
  ];
  for (const [n, [key, byVendor]] of ranked.slice(0, 2).entries()) {
    const [categoryId, cityPath] = key.split("|");
    const city = await prisma.location.findUniqueOrThrow({ where: { path: cityPath } });
    const start = new Date(todayUtc + (21 + n * 9) * 86_400_000);
    const request = await prisma.tripRequest.create({
      data: {
        touristId: tourists[n].id,
        categoryId,
        locationId: city.id,
        startDate: start,
        endDate: new Date(start.getTime() + 2 * 86_400_000),
        people: n === 0 ? 3 : 2,
        budget: n === 0 ? null : 30_000,
        note: requestNotes[n],
        contactPhone: `+92300000000${n + 1}`,
        expiresAt: new Date(Date.now() + (48 - n * 20) * 3_600_000),
      },
    });
    if (n > 0) continue;
    for (const [i, listing] of [...byVendor.values()].slice(0, 3).entries()) {
      await prisma.offer.create({
        data: {
          requestId: request.id,
          vendorId: listing.vendorId,
          listingId: listing.id,
          price: Math.round(((listing.startingPrice ?? 10_000) * 2 * (1 + i * 0.08)) / 500) * 500,
          note: offerNotes[i],
        },
      });
    }
  }

  // A complete tour across two cities, with a question a tour company asked and the
  // tourist's answer, so tour companies and guides have something to respond to.
  const tourCategory = await prisma.category.findUniqueOrThrow({ where: { key: "TOUR_PACKAGE" } });
  const region = await prisma.location.findUniqueOrThrow({ where: { path: "pakistan/gilgit-baltistan" } });
  const tourCities = await prisma.location.findMany({ where: { path: { in: ["pakistan/gilgit-baltistan/hunza", "pakistan/gilgit-baltistan/skardu"] } } });
  const tourStart = new Date(todayUtc + 40 * 86_400_000);
  const tour = await prisma.tripRequest.create({
    data: {
      touristId: tourists[0].id,
      categoryId: tourCategory.id,
      locationId: region.id,
      places: tourCities.map((c) => c.id),
      services: ["STAY", "TRANSPORT", "GUIDE"],
      stayLevel: "COMFORT",
      startDate: tourStart,
      endDate: new Date(tourStart.getTime() + 5 * 86_400_000),
      people: 4,
      budget: 300_000,
      note: "Family of four with two children, by road from Islamabad. Hunza first, then Skardu. Short walks only, no hard treks.",
      contactPhone: "+923000000001",
      expiresAt: new Date(Date.now() + 100 * 3_600_000),
    },
  });
  const tourCompany = await prisma.vendor.findFirst({ where: { providerType: "TOUR_OPERATOR", verificationStatus: "APPROVED" } });
  if (tourCompany) {
    await prisma.requestQuestion.create({
      data: {
        requestId: tour.id,
        vendorId: tourCompany.id,
        question: "Would you like one night in Fairy Meadows on the way to Skardu, or stay on the main road?",
        answer: "One night in Fairy Meadows would be lovely if the walk is easy for children.",
        answeredAt: new Date(),
      },
    });
  }

  // One vendor and listing waiting in the admin queue.
  const pendingUser = await prisma.user.create({
    data: {
      name: "Sample Owner Pending",
      email: "pending@paharsafar.test",
      passwordHash,
      role: "VENDOR",
      vendor: {
        create: {
          displayName: "Gulmit Homestay",
          kind: "COMPANY",
          providerType: "HOTEL",
          phone: "+923000009999",
          verificationStatus: "PENDING",
          payoutMethod: "EASYPAISA",
          payoutAccount: "03000009999",
        },
      },
    },
    include: { vendor: true },
  });
  const placeholderKey = "sample-cnic.png";
  await writeFile(
    path.join(STORAGE, "private", placeholderKey),
    Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
  );
  await prisma.kyc.create({
    data: {
      ...sampleKyc("Sample Owner Pending", "Gulmit Homestay"),
      status: "PENDING",
      reviewedAt: null,
      user: { connect: { id: pendingUser.id } },
      documents: {
        create: (["ID_FRONT", "ID_BACK", "SELFIE", "BUSINESS_REGISTRATION"] as const).map((type) => ({
          type,
          storageKey: placeholderKey,
          contentType: "image/png",
        })),
      },
    },
  });
  const pendingSlug = "homestay-with-orchard-in-gulmit";
  const pendingFile = `${pendingSlug}-1.svg`;
  await writeFile(path.join(STORAGE, "public/seed", pendingFile), scene(501, 210));
  await prisma.listing.create({
    data: {
      slug: pendingSlug,
      vendorId: pendingUser.vendor!.id,
      categoryId: categories.STAY.id,
      locationId: locationIds[`${BASE}/hunza/gulmit`],
      title: "Homestay with apricot orchard in Gulmit",
      description: "A homestay surrounded by apricot trees, close to the Gulmit carpet centre and the Attabad Lake viewpoints.",
      tags: ["homestay", "gulmit"],
      photos: [`/uploads/seed/${pendingFile}`],
      attributes: { propertyType: "guest_house", amenities: ["hot_water", "mountain_view"] },
      languages: ["Urdu", "Wakhi"],
      cancellationPolicy: "flexible",
      status: "PENDING",
      draftStep: 6,
      startingPrice: 7000,
      packages: { create: [{ tier: "BASIC", name: "Double room", price: 7000, details: "Double room with breakfast.", fields: stay("Double", 2, "breakfast") }] },
    },
  });

  const ridgeline = await prisma.vendor.findUniqueOrThrow({ where: { id: vendorIds.ridgeline.id }, select: { userId: true } });
  await prisma.notification.createMany({
    data: [
      { userId: ridgeline.userId, type: "bookingRequested", params: { name: "Ayesha", listing: SAMPLES[0].title }, link: "/vendor/bookings" },
      { userId: ridgeline.userId, type: "reviewReceived", params: { name: "Bilal", rating: "5", listing: SAMPLES[1].title }, link: "/vendor/bookings" },
    ],
  });

  // Spreads sample signups over recent months.
  await prisma.$executeRaw`UPDATE \`User\` SET createdAt = NOW(3) - INTERVAL FLOOR(RAND() * 110 * 86400) SECOND`;
  await prisma.$executeRaw`UPDATE \`Vendor\` v JOIN \`User\` u ON u.id = v.userId SET v.createdAt = u.createdAt`;
  // Sample accounts count as having confirmed their email, so every flow can be tried at once.
  await prisma.$executeRaw`UPDATE \`User\` SET emailVerifiedAt = createdAt`;

  // Guides and drivers who work with companies: two confirmed links, one person who
  // works with two companies, and one request waiting for the company to answer.
  const idOf = (key: string) => vendorIds[key].id;
  await prisma.membership.createMany({
    data: [
      { companyId: idOf("ridgeline"), memberId: idOf("heritage"), role: "GUIDE", status: "ACTIVE", requestedBy: "COMPANY" },
      { companyId: idOf("baltoro"), memberId: idOf("heritage"), role: "GUIDE", status: "ACTIVE", requestedBy: "MEMBER" },
      { companyId: idOf("k4x4"), memberId: idOf("tato"), role: "DRIVER", status: "ACTIVE", requestedBy: "COMPANY" },
      { companyId: idOf("baltoro"), memberId: idOf("nanga"), role: "GUIDE", status: "PENDING", requestedBy: "MEMBER" },
    ],
  });

  await seedBlog(prisma);

  console.log(`Seeded ${SAMPLES.length} live listings and 1 pending. Password for all accounts: ${PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
