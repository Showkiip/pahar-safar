import { PrismaClient, type CategoryKey, type PostTopic } from "@prisma/client";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { readingMinutes } from "../src/lib/blog";

// Starter articles for development. Existing articles with the same address are
// left alone, so this is safe to run repeatedly and never removes anything.
const BASE = "pakistan/gilgit-baltistan";
const AUTHOR = "Pahar Safar Team";

type Article = {
  slug: string;
  title: string;
  excerpt: string;
  topic: PostTopic;
  place?: string;
  category?: CategoryKey;
  daysAgo: number;
  hue: number;
  alt: string;
  body: string;
};

const ARTICLES: Article[] = [
  {
    slug: "best-time-to-visit-hunza",
    title: "Best time to visit Hunza: a season-by-season guide",
    excerpt: "Blossom in spring, long clear days in summer, gold poplars in autumn and quiet snow in winter. Here is how to choose your season in Hunza.",
    topic: "DESTINATIONS",
    place: "hunza",
    category: "STAY",
    daysAgo: 4,
    hue: 200,
    alt: "Illustration of layered mountain ridges under a pale blue sky",
    body: `Hunza is open all year, but each season gives you a different valley. Your choice depends on whether you want blossom, easy roads, autumn colour or empty guesthouses.

## Spring: March to May

Apricot and cherry trees flower across central Hunza from around late March into April. The exact week shifts with the weather, so keep a day or two spare if blossom is the reason you are going.

Days are mild and nights are still cold. Pack a warm layer even if Islamabad already feels like summer.

## Summer: June to August

This is the busiest time and the easiest for travel. Days are long, high passes are usually open, and guesthouses fill up, especially around Eid and school holidays.

- Book rooms in Karimabad and around Attabad Lake early
- Expect more traffic on the Karakoram Highway
- Carry a light jacket for evenings

## Autumn: September to November

Many travellers think this is the best time of all. Poplars and fruit trees turn yellow and orange from around mid-October, the air is clear, and the crowds thin out.

Nights get cold quickly by November, so check that your room has heating. You can [compare hotels in Hunza](/${BASE}/hunza/hotels) and ask owners directly.

## Winter: December to February

Winter is quiet and beautiful, and very cold. Some hotels close, and power cuts are more common. It suits travellers who want stillness and do not mind a basic setup.

Heavy snow can close the road for short periods, so leave room in your plan.

## Which season should you choose?

For a first trip, go in **late April** or **mid-October**. You get colour, comfortable days and fewer people than in July. Once you know your dates, a [local guide in Hunza](/${BASE}/hunza/guides) can help you plan the days around the weather.`,
  },
  {
    slug: "how-to-reach-fairy-meadows",
    title: "How to reach Fairy Meadows: jeep track, hike and what to expect",
    excerpt: "The last part of the journey to Fairy Meadows is a narrow jeep track and a walk uphill. Here is how the route works and how to prepare for it.",
    topic: "ROADS",
    place: "fairy-meadows",
    category: "TRANSPORT",
    daysAgo: 12,
    hue: 30,
    alt: "Illustration of dark mountain ridges in warm evening light",
    body: `Fairy Meadows sits on the north side of Nanga Parbat, at about 3,300 metres. No road goes all the way there, and that is a large part of its appeal. The route has three stages.

## Stage 1: reach Raikot Bridge

Raikot Bridge is on the Karakoram Highway, between Chilas and Gilgit. Most travellers come from Gilgit or Chilas, and private cars are usually left here.

## Stage 2: the jeep track to Tato

From Raikot, local jeeps climb a narrow track cut into the mountainside. It takes around an hour or more, and there are long drops beside the road. Local drivers do this every day, and private cars cannot make the trip.

You can [compare jeeps for Fairy Meadows](/${BASE}/fairy-meadows/jeeps) before you travel, and confirm the pick-up point and return day with the driver.

## Stage 3: the walk to the meadows

From the end of the jeep track, you walk uphill for roughly two to three hours, depending on your fitness. Ponies are often available if you would rather not walk, or if you need help with luggage.

## When to go

The usual season runs from around May or June until October. Snow can block the path outside those months, so check conditions with your camp before you set off.

## What to carry

- A small backpack, with your main bag left behind or on a pony
- Warm layers, as nights are cold even in July
- Good walking shoes
- Cash, as there are no ATMs on this route
- A torch or headlamp

> Start the jeep ride early in the day. It gives you time to walk up in daylight.

Once you are up there, most people stay at least two nights. It takes time to rest, and the view of Nanga Parbat changes through the day. Take a look at [places to stay at Fairy Meadows](/${BASE}/fairy-meadows/hotels).`,
  },
  {
    slug: "islamabad-to-skardu-road-or-flight",
    title: "Islamabad to Skardu: road or flight?",
    excerpt: "The flight is short but depends on the weather. The road takes much longer but lets you stop along the way. Here is how to decide between them.",
    topic: "ROADS",
    place: "skardu",
    category: "TRANSPORT",
    daysAgo: 21,
    hue: 215,
    alt: "Illustration of grey mountain ridges beneath a soft blue sky",
    body: `Skardu is one of the main gateways to Baltistan, and there are two ways to get there from Islamabad. Your choice mostly comes down to how much time you have and how flexible your dates are.

## Flying to Skardu

The flight takes around an hour and passes through some of the highest mountain scenery in the world. Skardu flights depend heavily on the weather and are often delayed or cancelled when visibility is poor.

If you fly, keep a spare day at the end of your trip. Do not plan an international connection for the same day.

## Going by road

The road journey usually takes a long day or more, and many people split it across two days. There are two common routes:

1. Along the **Karakoram Highway** through Besham and Chilas, then on to the Skardu road
2. Through **Naran and Babusar Pass**, which is open only in the warmer months, usually around June to October

The road along the Indus to Skardu is dramatic, but landslides can cause delays, especially in monsoon season and early spring.

## Which is better?

- **Short trip with flexible dates:** try flying one way
- **Fixed return date:** come back by road, or leave a buffer day
- **Family or group with luggage:** a private vehicle can be more comfortable and lets you stop along the way

## Getting around once you arrive

Places like Shigar, Khaplu and Deosai are spread out, and Deosai needs a 4x4. It is easiest to [hire a jeep in Skardu](/${BASE}/skardu/jeeps) for the days you need one. For nights in town, [compare hotels in Skardu](/${BASE}/skardu/hotels).

Check the latest flight schedules and road conditions close to your travel date, as both change often.`,
  },
  {
    slug: "things-to-do-in-astore-valley",
    title: "Things to do in Astore Valley",
    excerpt: "Astore is greener and quieter than its famous neighbours. Rama Meadows, the Rupal side of Nanga Parbat and the road to Deosai all start here.",
    topic: "DESTINATIONS",
    place: "astore",
    category: "GUIDE",
    daysAgo: 33,
    hue: 150,
    alt: "Illustration of green-toned mountain ridges under a pale sky",
    body: `Astore gets fewer visitors than Hunza or Skardu, which is exactly why many travellers like it. The valley branches off the Karakoram Highway near Bunji and climbs toward the south side of Nanga Parbat.

## Rama Meadows and Rama Lake

Rama Meadows is a wide green plateau above Astore town, surrounded by pine forest. From there, a walk leads up to Rama Lake, with views toward Nanga Parbat. It makes a good day out, and it is the easiest introduction to the valley.

## Tarishing and the Rupal Face

Further up the valley, Tarishing village is the starting point for walks toward the Rupal Face of Nanga Parbat, one of the tallest mountain walls in the world. Even a short walk beyond the village is worth the trip. For anything longer, go with [a local guide in Astore](/${BASE}/astore/guides).

## The road to Deosai

From Astore, a road goes up through Chilim to the Deosai plains, and on toward Skardu. It is usually passable only in the summer months and needs a capable vehicle. This route lets you combine Astore and Skardu in one journey without going back the way you came.

## Practical notes

- Mobile coverage is limited outside the main settlements
- Accommodation is simpler than in Hunza, so confirm what is included
- Carry enough cash for your whole stay
- Local transport can be arranged in advance through [jeep owners in Astore](/${BASE}/astore/jeeps)

Plan on at least three days. The roads are slow, and the best parts of the valley reward an unhurried visit.`,
  },
  {
    slug: "what-to-pack-for-gilgit-baltistan",
    title: "What to pack for a trip to Gilgit-Baltistan",
    excerpt: "Temperatures swing widely, ATMs are scarce and mobile signal comes and goes. A short packing list that fits how travel really works in the north.",
    topic: "PLANNING",
    daysAgo: 46,
    hue: 260,
    alt: "Illustration of purple-toned mountain ridges at dusk",
    body: `Packing for Gilgit-Baltistan is about being ready for change. A hot afternoon in a valley can turn into a cold night within hours, and shops become sparse once you leave the main towns.

## Clothing

Layers work better than one heavy coat.

- A base layer and a warm fleece
- A windproof jacket, even in summer
- Comfortable shoes with good grip
- A hat and sunglasses, because the sun is strong at altitude
- Modest clothing that covers arms and legs, in keeping with local customs

## Money

Carry enough cash. ATMs are found in larger towns such as Gilgit and Skardu, but they can run out or stop working, and many small hotels and drivers only take cash. Keep some small notes for tea stops and tips.

## Phone and power

Coverage varies widely. SCOM generally works best in the region, and other networks may drop out in remote valleys. Save maps for offline use before you leave.

Power cuts are common, particularly in winter, so bring a power bank and a torch.

## Health

- Any regular medicine you take, with extra for delays
- Sunscreen and lip balm
- Something for an upset stomach
- Motion sickness tablets, if winding roads affect you

Go up slowly and drink plenty of water. If you feel unwell at altitude, come down and get medical advice.

## Leave room in your plan

Landslides and weather can close roads with little warning. An extra day at the end of your trip removes most of the stress. It also helps to book with [owners and drivers based in the region](/${BASE}), since they know current road conditions.`,
  },
  {
    slug: "traditional-food-to-try-in-hunza",
    title: "Traditional food to try in Hunza",
    excerpt: "Chapshuro, diram fiti, apricot soups and walnut cake. A short guide to the dishes worth looking for when you visit Hunza.",
    topic: "CULTURE",
    place: "hunza",
    daysAgo: 58,
    hue: 15,
    alt: "Illustration of warm orange-toned mountain ridges at sunset",
    body: `Food in Hunza is shaped by what grows in the valley: apricots, walnuts, mulberries, wheat and buckwheat. Local cafes and family kitchens are the best places to try it.

## Chapshuro

Often described as a Hunza meat pie, chapshuro is thin bread stuffed with spiced minced meat and cooked on a griddle. It is filling, cheap and the first dish most visitors look for.

## Diram fiti

Diram fiti is a sweet dish made from sprouted wheat flour, usually served with apricot oil. It has a soft, malty taste and is rarely found outside the region.

## Dowdo

Dowdo is a hearty noodle soup, often made with meat stock and vegetables. It is especially good on a cold evening.

## Apricots, in every form

Hunza is known for its apricots. In summer they are eaten fresh, and through the rest of the year you will find them dried, pressed for oil, or cooked into soups and sauces. Dried apricots and walnuts are good to carry on long drives.

## Walnut and apricot cake

Karimabad's cafes are known for walnut cake and apricot cake. Stopping for a slice with tea is a simple pleasure after a walk up to Baltit Fort.

## Where to try it

- Small family-run cafes in Karimabad and Altit
- Guesthouses that cook at home, so ask your host in advance
- Local food festivals, when they take place

Many [guesthouses in Hunza](/${BASE}/hunza/hotels) will prepare traditional meals if you ask ahead. A [local guide](/${BASE}/hunza/guides) can also point you to the kitchens that do it best.`,
  },
];

function coverSvg(seed: number, hue: number) {
  let x = seed * 7919 + 13;
  const rnd = () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
  const ridge = (base: number, amp: number) => {
    const points = ["0,630"];
    for (let px = 0; px <= 1200; px += 100) points.push(`${px},${Math.round(base - rnd() * amp)}`);
    points.push("1200,630");
    return points.join(" ");
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,78%)"/><stop offset="1" stop-color="hsl(${hue + 25},60%,92%)"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#s)"/>
<polygon points="${ridge(340, 170)}" fill="hsl(${hue},18%,62%)"/>
<polygon points="${ridge(450, 130)}" fill="hsl(${hue},22%,42%)"/>
<polygon points="${ridge(560, 80)}" fill="hsl(${hue},28%,26%)"/>
</svg>`;
}

export async function seedBlog(prisma: PrismaClient) {
  const url = process.env.DATABASE_URL ?? "";
  if (process.env.NODE_ENV === "production" || !/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
    throw new Error("Sample articles only go into a local development database.");
  }

  const dir = path.resolve(process.env.STORAGE_DIR ?? "./storage", "public/seed");
  await mkdir(dir, { recursive: true });

  let added = 0;
  for (const [index, article] of ARTICLES.entries()) {
    if (await prisma.post.findUnique({ where: { slug: article.slug }, select: { id: true } })) continue;

    const file = `blog-${article.slug}.jpg`;
    await writeFile(path.join(dir, file), await sharp(Buffer.from(coverSvg(index + 1, article.hue))).jpeg({ quality: 82 }).toBuffer());

    const [location, category] = await Promise.all([
      article.place ? prisma.location.findUnique({ where: { path: `${BASE}/${article.place}` }, select: { id: true } }) : null,
      article.category ? prisma.category.findUnique({ where: { key: article.category }, select: { id: true } }) : null,
    ]);
    const publishedAt = new Date(Date.now() - article.daysAgo * 86_400_000);

    await prisma.post.create({
      data: {
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        body: article.body,
        topic: article.topic,
        authorName: AUTHOR,
        coverPhoto: `/uploads/seed/${file}`,
        coverAlt: article.alt,
        readingMinutes: readingMinutes(article.body),
        status: "PUBLISHED",
        publishedAt,
        createdAt: publishedAt,
        updatedAt: publishedAt,
        locationId: location?.id,
        categoryId: category?.id,
      },
    });
    added++;
  }
  console.log(`Added ${added} sample articles.`);
}

if (process.argv[1]?.endsWith("seed-blog.ts")) {
  const prisma = new PrismaClient();
  seedBlog(prisma)
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
