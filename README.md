# Pahar Safar

Marketplace for hotels, jeeps and guides in Gilgit-Baltistan. This is Phase 1 (MVP).
To put it online, see [DEPLOY.md](DEPLOY.md). For everything else (every feature, rule, the mobile app and its API), read [docs/GUIDE.md](docs/GUIDE.md).

## Run it

Needs Node 22+ and MySQL from Homebrew (`brew install mysql`). The database is MySQL, the same as on Hostinger.
`npm run db:up` starts the project's own MySQL on 127.0.0.1:3308 with its data in `~/.pahar-safar` (no Docker needed; `npm run db:up:docker` still works).

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET: openssl rand -base64 32
npm run db:up               # MySQL on 127.0.0.1:3308 (npm run db:down stops it)
npm run db:push
npm run db:seed
npm run dev                 # http://localhost:3000
```

## Sample accounts

All use the password `password123`.

| Role                                  | Login                       |
| ------------------------------------- | --------------------------- |
| Admin (everything)                    | `admin@paharsafar.test`     |
| Moderator (review queues only)        | `moderator@paharsafar.test` |
| Company (hotel) with a guide on team  | `ridgeline@paharsafar.test` |
| Company (tour operator), 1 join request waiting | `baltoro@paharsafar.test` |
| Individual guide, works with 2 companies | `heritage@paharsafar.test` |
| Individual driver                     | `tato@paharsafar.test`      |
| Vendor waiting for identity review    | `pending@paharsafar.test`   |
| Tourist, verified                     | `ayesha@paharsafar.test`    |
| Tourist, not verified yet             | `sana@paharsafar.test`      |
| Tourist, waiting for review           | `hira@paharsafar.test`      |

Seed data is fictional: vendors, reviews and the mountain illustrations used as
photos. `db:seed` wipes every table and only runs against the local dev database on port 3308 (never production).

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
| Public pages (header + footer)  | `src/app/(site)/`         |
| Admin console (sidebar layout)  | `src/app/admin/`, sections in `src/components/admin-shell.tsx` |

## Behaviour worth knowing

- The vendor form has six tabs. Required fields show a red `*`, and optional ones say "(optional)".
- Admin pages live under `/admin`: overview, vendors, listings, bookings, reviews and users.
- Analytics is at `/admin/analytics` (whole marketplace) and `/vendor/analytics` (that vendor only). Both use `src/lib/analytics.ts`.
- Hiding a review removes it from the listing and the rating but keeps it on record.
- Saving any wizard step on a live listing takes it offline until an admin approves it again.
- A listing can be approved only after its vendor is approved.
- Either the tourist or the vendor can mark a booking completed once its end date has passed.
- Identity documents, licences and vehicle papers are stored outside the public file area and only admins can open them.

## Sign-up, sign-in and security

- **Sign-up** needs a name, an email and a password; the mobile number is optional.
  Passwords need 10+ characters with letters and numbers, and common passwords or ones
  containing the person's name or email are refused. Throwaway email domains are refused.
- **Email confirmation.** A link is emailed after sign-up. Until it is confirmed, the
  account cannot book, post trip requests or submit an identity check. Opening the link
  shows a button, so mail scanners that open links cannot confirm by accident. In
  development without `SMTP_URL`, the link is shown on the page instead.
- **Bots.** Public forms carry a hidden field and a signed time stamp: a filled hidden
  field, a form sent back within 2 seconds, or a forged stamp is refused. No captcha.
- **Wrong passwords.** 5 in a row lock the account for 15 minutes (an admin can unlock it
  on the Users page). Unknown emails get the same message as wrong passwords and take the
  same time to answer, so the form does not reveal who has an account.
- **Forgot password** always gives the same answer. Reset links work once, for 30 minutes.
  A reset, a password change or "Sign out of all devices" ends every older session.
- **Rate limits** (stored in MySQL, so they hold across restarts): sign-in 100 per 15 min
  per IP, completed sign-ups 20 per hour per IP, reset emails 3 per hour per address.
  IP limits are high on purpose, because mobile networks put many people behind one IP.
- **Links and tokens** are random 32-byte values; only their SHA-256 hash is stored.
- **SQL injection.** All database access goes through Prisma. The few raw queries use
  Prisma's tagged templates, which send values as bound parameters; none build SQL from text.
- **HTML injection.** Nothing user-written is rendered as HTML. Formatting is turned into
  React elements, and links only allow `http(s)` and site paths.
- **Headers.** A Content Security Policy that only allows the site's own files, no framing,
  `nosniff`, a strict referrer policy, camera/microphone/location off, and HSTS in production.

### Roles and permissions

What each role may do is one table in `src/lib/permissions.ts`. Every admin page and
action checks a permission there, close to the data, and answers "not found" otherwise.

| Role | Dashboard | Can |
| --- | --- | --- |
| Tourist | `/account` | Book, post trip requests, review completed trips |
| Vendor | `/vendor` | List services, answer bookings, send offers, manage a team |
| Moderator | `/admin` | Identity checks, listing approval, hide reviews, view bookings, close trip requests |
| Admin | `/admin` | Everything, plus vendors, analytics, blog, users and roles, cancelling bookings, deleting records |

Admins change roles (tourist, moderator, admin) on **Admin → Users**. Nobody can change
their own role, the last admin cannot be removed, and vendor accounts keep their role.
A role change takes effect on the next page load, because the role is read from the
database on every request.

Every admin list is a table with status tabs, search and row actions, and every record
has a detail page. Steps that affect someone (reject, suspend, cancel, close) open a
dialog that asks for a reason, which the person is shown. Deleting is for records with
no history: an account or listing with bookings or reviews is refused, and should be
suspended or taken offline instead. A suspended account is signed out everywhere and
cannot sign in; its bookings and reviews stay. Admins cannot suspend or delete
themselves or another admin.

## Account types, identity checks and teams

Vendors choose an account type when they sign up:

- **Company**: hotel or guest house, travel agency, tour operator company, transport company.
- **Individual**: tour guide, driver or jeep owner, freelance tour operator.

**Identity check (KYC).** Everyone verifies once at `/verification`: full name, CNIC or
passport number, date of birth (18 or older), photos of the ID (front and back for a
CNIC, the photo page for a passport) and a selfie holding the ID. Companies also give
the registered business name, registration or NTN number, address and certificate, and
optionally a tourism licence. Files are stored privately and only admins can open them,
at `/admin/kyc`.

- Tourists can book and post trip requests once they have **submitted** the check, so
  the review queue never blocks them. A rejected check blocks them until they fix it.
- For a vendor, the identity check **is** the vendor approval: approving it approves the
  vendor, and rejecting it takes their listings offline. Listings still need their own
  approval. Driver's licence and vehicle papers are still asked for per listing.
- The admin sees a warning when the same ID number appears on more than one account.
- A verified person cannot edit their check. A verified person who later opens a
  company account is asked for the business details only.

**Teams.** At `/vendor/team`, a company adds guides, drivers and operators by the email
or phone they sign in with, and an individual searches for approved companies and asks
to join. The other side confirms, so nobody can claim a company on their own. One
person can work with several companies. Confirmed links between approved accounts show
on listing pages ("Works with ..." or "3 team members"). Rules are in
`src/lib/accounts.ts`.

## Trip requests (offers from vendors)

A tourist can post what they need instead of searching: a service, a city, dates,
people, an optional budget and a description. Approved vendors with a live listing in
that category and city get a notification and can send one offer each: a total price,
which listing it is for, and what is included. The tourist compares offers by price,
rating, vendor level and response time, then accepts one.

- Pages: `/requests` and `/requests/new` for tourists, `/vendor/requests` for vendors,
  `/admin/requests` for admins.
- Accepting an offer creates a booking that is already confirmed, because the vendor
  agreed to the price. Other offers are closed and their vendors are told. From there it
  is a normal booking: cancel, complete and review work as usual.
- Vendors cannot see each other's offers, and a request takes at most 8 active offers.
- Phone numbers stay private until an offer is accepted. Notes with phone numbers,
  emails or chat links are rejected.
- A request stops taking offers after 72 hours or when the trip starts, whichever is
  first. The tourist can still accept an existing offer until the trip starts.
- A tourist can have 3 open requests at a time.
- Rules and limits are in `src/lib/trip-requests.ts`, server logic in `src/actions/trip-request.ts`.

## Notifications

Every event appears in the bell inside the app. It is also sent by email (when
`SMTP_URL` and `EMAIL_FROM` are set) and by WhatsApp (when `WHATSAPP_TOKEN` and
`WHATSAPP_PHONE_ID` are set), each with its own subject and its own WhatsApp template.
The templates to submit to Meta are in `docs/whatsapp-templates.md`. Each send's result
is stored on the `Notification` row. Failed sends are not retried.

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

## Database changes

Tags, photos and languages are stored as JSON lists, because MySQL has no list columns.
`src/lib/db.ts` turns them back into plain lists on every read.

Locally, `npm run db:push` keeps the database in step with `prisma/schema.prisma`.
Production uses migrations in `prisma/migrations` (`npm run db:migrate`), so add one with
`npx prisma migrate dev --name what-changed` for every schema change you ship.

## Checks

```bash
npm run lint    # type check
npm test        # unit tests
```
