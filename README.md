# Pahar Safar

Marketplace for hotels, jeeps and guides in Gilgit-Baltistan. This is Phase 1 (MVP).

## Run it

Needs Node 22+ and Docker.

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET: openssl rand -base64 32
npm run db:up               # Postgres on 127.0.0.1:5433
npm run db:push
npm run db:seed
npm run dev                 # http://localhost:3000
```

## Sample accounts

All use the password `password123`.

| Role    | Login                       |
| ------- | --------------------------- |
| Admin   | `admin@paharsafar.test`     |
| Vendor  | `ridgeline@paharsafar.test` |
| Tourist | `ayesha@paharsafar.test`    |

Seed data is fictional: vendors, reviews and the mountain illustrations used as
photos. `db:seed` wipes every table and refuses to run against a non-local database.

## Where things are

| What                            | Where                     |
| ------------------------------- | ------------------------- |
| All UI text (add Urdu here)     | `src/lib/strings.ts`      |
| Fields and documents by category | `src/lib/categories.ts`  |
| Ranking and Top Rated rules     | `src/lib/ranking.ts`      |
| File storage (swap for cloud)   | `src/lib/storage.ts`      |
| Data model                      | `prisma/schema.prisma`    |
| Server-side business rules      | `src/actions/`            |
| Accent colour                   | `src/app/globals.css`     |

## Behaviour worth knowing

- The vendor form has six tabs. Required fields show a red `*`, and optional ones say "(optional)".
- Admin pages live under `/admin`: overview, vendors, listings, bookings, reviews and users.
- Analytics is at `/admin/analytics` (whole marketplace) and `/vendor/analytics` (that vendor only). Both use `src/lib/analytics.ts`.
- Hiding a review removes it from the listing and the rating but keeps it on record.
- Saving any wizard step on a live listing takes it offline until an admin approves it again.
- A listing can be approved only after its vendor is approved.
- Either the tourist or the vendor can mark a booking completed once its end date has passed.
- CNIC, license and vehicle papers are stored outside the public file area and only admins can open them.

## Notifications

Every event appears in the bell inside the app. To also send outside it, set the
`WHATSAPP_*` and/or `SMTP_URL` values shown in `.env.example`. WhatsApp is used when
the person has a phone number, and email otherwise. Each send's result is stored on the
`Notification` row. Failed sends are not retried.

## Blog

Admins write articles at `/admin/blog`. A draft needs only a title; publishing also
needs a summary, at least 300 characters of article, a cover image and an image
description. An article's address is fixed once it has been published, so existing
links keep working. Only drafts can be deleted, so remove a live article by moving it
to drafts first.

Public pages are `/blog`, `/blog/topic/<topic>` and `/blog/<address>`, plus an RSS feed
at `/blog/feed.xml`. Published articles are added to the sitemap automatically. Set
`NEXT_PUBLIC_SITE_URL` to the real domain before launch, because canonical links, the
sitemap and share images are all built from it.

`npm run db:seed:blog` adds the sample articles to a local database without removing
anything.

## Checks

```bash
npm run lint    # type check
npm test        # unit tests
```
