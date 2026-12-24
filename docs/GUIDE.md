# Pahar Safar: complete guide

Pahar Safar is a travel marketplace for Gilgit-Baltistan. Travellers find hotels,
jeeps, drivers and guides, or post the trip they want and let vendors bid on it, much
like Upwork. It has a **website** (Next.js) and a **mobile app** (Expo, for iPhone and
Android) that share one database and one set of rules.

This guide explains everything built so far: what each part does, the rules behind it,
where the code lives, and how to run, test and deploy it.

- [README.md](../README.md): a short version for developers.
- [DEPLOY.md](../DEPLOY.md): putting the site online on Hostinger, step by step.

---

## Contents

1. [Run it on your computer](#1-run-it-on-your-computer)
2. [Open the app on your phone](#2-open-the-app-on-your-phone)
3. [Sample accounts](#3-sample-accounts)
4. [Who uses it: roles](#4-who-uses-it-roles)
5. [Signing up and security](#5-signing-up-and-security)
6. [Identity checks (KYC) and account types](#6-identity-checks-kyc-and-account-types)
7. [Vendors: listings, levels and teams](#7-vendors-listings-levels-and-teams)
8. [Search and listing pages](#8-search-and-listing-pages)
9. [Bookings and cancellations](#9-bookings-and-cancellations)
10. [Trip requests and offers (the bidding system)](#10-trip-requests-and-offers-the-bidding-system)
11. [Daily limits](#11-daily-limits)
12. [Chat](#12-chat)
13. [PDF day-by-day plans](#13-pdf-day-by-day-plans)
14. [After an offer is accepted](#14-after-an-offer-is-accepted)
15. [Notifications](#15-notifications)
16. [Admin console](#16-admin-console)
17. [Blog](#17-blog)
18. [The mobile app](#18-the-mobile-app)
19. [Mobile API reference](#19-mobile-api-reference)
20. [How the code is organised](#20-how-the-code-is-organised)
21. [Database](#21-database)
22. [Settings (environment variables)](#22-settings-environment-variables)
23. [Testing](#23-testing)
24. [Deploying](#24-deploying)
25. [History: what was built, in order](#25-history-what-was-built-in-order)
26. [What comes next](#26-what-comes-next)
27. [Troubleshooting](#27-troubleshooting)

---

## 1. Run it on your computer

You need **Node 22+** and **MySQL from Homebrew** (`brew install mysql`). Docker is no longer needed.
`npm run db:up` starts the project's own MySQL server on 127.0.0.1:3308, with its data in
`~/.pahar-safar/mysql`. It does not touch any other MySQL on the machine (for example one on
port 3306). `npm run db:down` stops it and `npm run db:status` says whether it is running.
The old Docker setup still works with `npm run db:up:docker`.

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET: openssl rand -base64 32
npm run db:up               # starts the project's MySQL on 127.0.0.1:3308
npm run db:migrate          # creates the tables
npm run db:seed             # adds sample vendors, listings and accounts
npm run dev                 # website on http://localhost:3000
```

`db:seed` wipes every table first. `db:seed`, `db:seed:blog` and `db:reset` only run against
the local development database (127.0.0.1 or localhost **on port 3308**) and never with
`NODE_ENV=production`. Production on Hostinger may also be `localhost`, but on port 3306, so it
is refused. `db:reset` checks this before it wipes anything.

To run the mobile app as well:

```bash
cd mobile
npm install
# mobile/.env.local tells the app where the website is:
#   EXPO_PUBLIC_API_URL=http://<your Mac's Wi-Fi IP>:3000
npx expo start --lan --port 8090
```

Find the Mac's Wi-Fi IP with `ipconfig getifaddr en0`. The phone uses that address to
reach the website, so `localhost` will not work on a phone.

> Port 8081 is used by another project on this Mac, which is why the app runs on 8090.

---

## 2. Open the app on your phone

1. Install **Expo Go** from the App Store or Play Store.
2. Put the phone on the **same Wi-Fi** as the Mac.
3. Start Expo **in your own terminal**: `cd mobile && npx expo start --lan --port 8090`.
   A QR code appears.
   - **iPhone:** scan it with the Camera app and tap "Open in Expo Go".
   - **Android:** open Expo Go and tap "Scan QR code".
4. Without a QR code: open Safari (or Chrome) on the phone and go to
   `exp://<Mac IP>:8090`, then tap **Open in Expo Go**.

Newer Expo Go versions have no "Enter URL" box. They list a server on their Home screen
only when Expo was started from the same Expo account the phone is signed in to. Run
`npx expo login` once in the terminal to make that happen.

You can also preview the app in a browser at `http://localhost:8090`.

---

## 3. Sample accounts

All sample accounts use the password **`password123`**. The admin and moderator accounts
are asked to set up two-step sign-in the first time they sign in (see section 5). To go back
to no setup locally, run `node scripts/reset-two-factor.mjs admin@paharsafar.test`.

| Who | Email |
| --- | --- |
| Admin (everything) | `admin@paharsafar.test` |
| Moderator (review queues only) | `moderator@paharsafar.test` |
| Traveller, identity check approved | `ayesha@paharsafar.test` (also bilal, omar, danish, mariam) |
| Traveller, not checked yet | `sana@paharsafar.test` |
| Traveller, check waiting for review | `hira@paharsafar.test` |
| Hotel company with a guide on its team | `ridgeline@paharsafar.test` |
| Tour operator company, one join request waiting | `baltoro@paharsafar.test` |
| Individual guide, works with 2 companies | `heritage@paharsafar.test` |
| Individual driver | `tato@paharsafar.test` |
| Vendor waiting for identity review | `pending@paharsafar.test` |

Other sample vendors: `indus`, `meadow`, `k4x4`, `astore`, `nanga` (all `@paharsafar.test`).
All sample data is fictional.

---

## 4. Who uses it: roles

| Role | Home page | What they can do |
| --- | --- | --- |
| **Traveller** (tourist) | `/account` | Search and book, post trip requests, compare offers, chat, review completed trips |
| **Vendor** | `/vendor` | List services, answer bookings, send offers on trip requests, chat, manage a team, see analytics |
| **Moderator** | `/admin` | Identity checks, approve listings, hide reviews, view bookings, close trip requests |
| **Admin** | `/admin` | Everything a moderator does, plus vendors, analytics, blog, users and roles, cancelling bookings, deleting records |

What each role may do is defined in one table, `src/lib/permissions.ts`. Every admin
page and action checks it, and answers "not found" to anyone without permission.

Admins change roles on **Admin → Users**. Nobody can change their own role, the last
admin cannot be removed, and vendor accounts keep the vendor role. The role is read
from the database on every request, so a change applies on the next page load.

---

## 5. Signing up and security

**Signing up** needs a name, email and password; a mobile number is optional.

- Passwords need 10+ characters with letters and numbers. Common passwords, and ones
  containing the person's name or email, are refused. Throwaway email domains are refused.
- A confirmation link is emailed. Until it is confirmed, the account cannot book, post
  trip requests or start an identity check. Without `SMTP_URL` (in development), the
  link is shown on the page instead.

**Signing in**

- Wrong passwords are counted **per account and per visitor address**. After 5 from one
  address within 15 minutes, sign-in to that account is paused **from that address only**, so
  someone who knows your email cannot lock you out of your own phone or computer.
- After 50 wrong passwords within an hour from all addresses together (guessing spread over
  many addresses), the whole account is locked for 60 minutes. An admin can unlock it.
- Resetting the password ends both kinds of pause straight away.
- The owner gets an email when either lock happens, at most one an hour for each kind.
- An unknown email gets the same message, and takes the same time to answer, as a wrong
  password. Nobody can find out who has an account.
- **Forgot password** always gives the same answer. Reset links work once, for 30 minutes.
- A password reset, a password change or "Sign out of all devices" ends every other session.

**Two-step sign-in for staff**

- Every admin and moderator needs a code from an authenticator app (Google Authenticator,
  Microsoft Authenticator, 1Password and so on) as well as the password. Travellers and
  vendors do not.
- A staff member without it is sent to **`/account/two-factor`** at sign-in. Until it is on,
  they are treated as a traveller everywhere and cannot open the admin area. Setup shows a
  QR code and the same key as text, then asks for one code.
- Turning it on shows **10 backup codes** once. Each works once instead of an app code. Only
  a hash of each is stored. On the same page, a staff member can make 10 new ones (the old
  ones stop working); it asks for a current app code first.
- Turning it on ends every session, so the person signs in again with password and code.
- At sign-in, the code box appears after the right password. A code that was already used
  is refused, so a code seen over someone's shoulder cannot be used again.
- Wrong codes: 5 per 15 minutes from one address, or 20 per hour in total, then codes are
  refused for a while. Right codes do not count.
- The app key is stored encrypted (AES-256-GCM) with a key made from `AUTH_SECRET`.
  **Changing `AUTH_SECRET` breaks every staff member's two-step sign-in**; they would each
  need a reset.
- **Lost phone:** an admin opens **Admin → Users → the person → Reset two-step sign-in**.
  The person sets it up again at their next sign-in, and gets a notification. Nobody can
  reset their own.
- **The only admin lost both phone and backup codes:** from your computer, run
  `DATABASE_URL="<database>" node scripts/reset-two-factor.mjs person@example.com`.
- Staff cannot sign in to the mobile app; they use the website.

**Protection against abuse**

- **Bots:** public forms carry a hidden field and a signed time stamp. A filled hidden
  field, a form sent back within 2 seconds, or a forged stamp is refused. There is no captcha.
- **Rate limits,** stored in MySQL so they survive restarts:
  - sign-in: 100 per 15 minutes per IP; in the app also 20 per 15 minutes per account and IP
  - sign-ups: 20 per hour per IP
  - reset emails: 3 per hour per address
- **Tokens:** every link and token is a random 32-byte value. Only its SHA-256 hash is stored.
- **Injection:** all database access goes through Prisma with bound parameters. Nothing
  a user writes is rendered as HTML.
- **Headers:** a strict Content Security Policy, no framing, `nosniff`, a strict
  referrer policy, camera, microphone and location turned off, and HSTS in production.
- **Visitor address:** read from `X-Real-IP`, which Hostinger's proxy sets, or else the
  **last** entry of `X-Forwarded-For`. Earlier entries are typed by the visitor and are never
  trusted, so nobody can dodge a limit by faking the header. If Cloudflare is ever put in
  front of Hostinger, this has to change (see `src/lib/client-ip.ts`).
- **Contact details before a booking:** see below.
- **Deleting an account:** see [Deleting your account](#deleting-your-account) below.
- **Private files:** identity documents, business documents, chat files and PDF plans are
  kept outside the public folder, and are served only to the people allowed to see them.
  Identity documents and business documents (registration, tourism licence) both need the
  `kyc.review` permission.


**Contact details before a booking**

Phone numbers, emails and links are refused until a booking is confirmed, so the booking,
the payment and the review stay on the site. The person sees one message: *"Contact details
are shared after booking. Remove the phone number, email or link."* Nothing is saved.

- **Where:** listings (title, tags, description, FAQ, packages, extras, questions for
  travellers and the category's text fields), booking requests (the message and answers),
  trip requests, offers (note and typed plan), questions and answers on requests, and chat.
  Business names at sign-up are checked too.
- **Allowed** in a chat once its booking is confirmed (accepting an offer confirms the
  booking straight away), and in team chats.
- **What it catches:** Pakistani mobiles in any format (`0300 1234567`, `+92 300-123-4567`,
  `0092…`, `300 1234567`), landlines and international numbers, digits written one by one
  (`0 3 0 0 …`), spelled out in English or Roman Urdu (`zero three double zero…`,
  `sifar teen sifar…`), O for zero (`O3OO…`), Urdu digits; emails, also as
  `ali at gmail dot com` or `ali (at) gmail (dot) com`; links (`https://`, `www.`, `name.com`,
  `name dot pk`, wa.me, t.me, bit.ly) and `insta @name`.
- **What it lets through:** prices (`Rs 25,000 30,000`, `25000 30000`), dates, times,
  counts and counting lists (`Day 1 2 3 … 10`), years, heights and ordinary words. It
  cannot read text inside photos or PDFs. File names in chat and offer PDFs are checked;
  a name with contact details is saved as `file.pdf` / `file.jpg`.
- **Links to our own site are allowed** (`https://paharsafar.com/trips/…`, `www.` or not).
  "Our site" is the host in `NEXT_PUBLIC_SITE_URL`, so set it to the real domain in
  production. Look-alikes (`paharsafar.com.evil.io`, `evil-paharsafar.com`) are still
  blocked, and so are emails `@` our domain and numbers or links inside the path.
- **Log:** every blocked attempt is saved (where, what kind, what it found, and the text cut
  to 500 characters), at most 60 an hour per person. Staff see a count on
  **Admin → Users** and the latest 20 on the person's page.
- The rule and its tests: `src/lib/contact-detection.ts`. Blocking and logging:
  `src/lib/contact-guard.ts`. To change the message, edit `contact.blocked` in
  `src/lib/strings.ts`.

<a id="deleting-your-account"></a>
**Deleting your account**

Anyone but staff can delete their own account: on the website at **Settings → Delete my
account** (`/account/delete`), and in the app at **Account → Delete account**.

- **Confirmation step:** the page lists what is removed and what stays. The person enters
  their password and types `DELETE`. Five tries an hour.
- **Not yet, if a trip is under way:** a booking that is requested, confirmed or in dispute
  (theirs, or on a vendor's listings) must be finished or cancelled first. The page says how
  many there are.
- **Staff** (admin, moderator) cannot do it here. Another admin removes the staff role first.
- **What is removed:** name (becomes "Deleted user"), email, phone, password, two-step
  key and backup codes, sign-in links, notifications, the contact-block log, the identity
  check (KYC) and its files, chat photos and PDFs they sent, and on their bookings the phone
  number, message and answers. Vendors also lose business documents, payout details and
  team links. Their listings become drafts (not shown anywhere) without photos or files,
  their business name becomes "Deleted user", and open offers are withdrawn.
- **What stays:** the row itself (with `deletedAt`), bookings, reviews, reported problems,
  trip requests (closed, without the phone) and chat message text. Others see
  "Deleted user". Nobody can send them a new message.
- **Sign out everywhere:** every website session and app token ends at once, and the
  account can never be signed in to again (the password is replaced with a random one).
  The email and phone are free to sign up again.
- **Admin → Users** shows them as "Deleted by the person", with nothing to edit, suspend or
  delete.
- The code: `src/lib/account-deletion.ts` (rules and tests) and
  `src/lib/account-deletion-service.ts` (the work), used by the website action and
  `POST /api/mobile/account/delete`.
---

## 6. Identity checks (KYC) and account types

**Account types.** Vendors choose one when they sign up:

- **Company:** hotel or guest house, travel agency, tour operator company, or transport company.
- **Individual:** tour guide, driver or jeep owner, or freelance tour operator.

**The identity check.** Everyone verifies once, at `/verification`:

- **Everyone gives:** full name, CNIC or passport number, and date of birth (18 or older).
- **Everyone uploads:** ID photos (front and back of a CNIC, or the passport photo page)
  and a selfie holding the ID.
- **Companies also give:** the business name, registration or NTN number, address and
  certificate, and optionally a tourism licence.

Staff review checks at `/admin/kyc`.

- **Travellers** can book and post requests as soon as they have *submitted* the check,
  so the review queue never blocks them. Until it is *approved*, they can have only one
  open request (see [Daily limits](#11-daily-limits)).
- **Vendors:** the identity check *is* the vendor approval. Approving it approves the
  vendor. Rejecting it takes the vendor's listings offline.
- If the same ID number appears on two accounts, the admin sees a warning.

Rules: `src/lib/accounts.ts`. Server actions: `src/actions/kyc.ts`.

---

## 7. Vendors: listings, levels and teams

### Listings

Vendors create listings with a six-step form: basics, details, photos, prices,
documents, and review. Required fields show a red `*`, and optional ones say "(optional)".

- **Categories:** stay, transport, guide, tour package, and activity. Each category has
  its own fields and required documents (`src/lib/categories.ts`).
- **Packages:** a listing can offer Basic, Standard and Premium packages, each with its
  own price.
- **Approval:** a new listing goes live only after an admin approves it, and only once
  the vendor is approved. Editing a live listing takes it offline until it is approved again.
- **Documents:** driver's licences and vehicle papers are asked for per listing.

### Vendor levels

Vendors move up as they earn good reviews. Each level allows more:

| Level | Listings | Photos per listing | PDFs per listing | New offers per day |
| --- | --- | --- | --- | --- |
| New | 3 | 5 | 1 | 10 |
| Verified | 7 | 8 | 3 | 30 |
| Top rated | 20 | 8 | 5 | No limit |

**Top rated** needs an average rating of 4.7 or more from at least 5 reviews, a
cancellation rate of 5% or less, and a clean recent cancellation record.
Rules: `src/lib/vendor-rules.ts` and `src/lib/ranking.ts`.

### Cancellation penalties

Only a vendor cancelling a booking they had already confirmed counts, within the last
90 days. Declining a request does not count, and neither does a traveller cancelling.

| Standing | When | Effect |
| --- | --- | --- |
| Good | No cancellations | None |
| Warning | 1 cancellation | Warned in the app and by message |
| Final warning | 2 cancellations | Ranks 15% lower in search |
| Restricted | 3 cancellations, or a rate over 20% | Ranks 30% lower; cannot add listings |
| Under review | 5 cancellations, or a rate over 30% | Ranks 50% lower; staff decide whether to suspend |

The rate counts only once the vendor has at least 5 confirmed bookings.
Code: `src/lib/cancellations.ts`.

### Teams

At `/vendor/team`, a company adds guides, drivers and operators using the email or
phone they sign in with. An individual can also search for approved companies and ask
to join one. The other side must confirm, so nobody can claim a company on their own.
One person can work with several companies. Confirmed teams show on listing pages, for
example "Works with …" or "3 team members".

---

## 8. Search and listing pages

- `/search` finds live listings by words, category, place, price range and minimum rating, sorted by best match, price or rating.
- Ranking uses a rating that is pulled toward the average when there are only a few
  reviews, so one 5-star review does not beat a long record of 4.8s. Vendors with a
  poor cancellation record rank lower.
- `/listing/<address>` shows photos, packages, the vendor's level and team, reviews,
  and a booking form.
- Pages have SEO titles, share images and a sitemap (`src/lib/seo.ts`).

---

## 9. Bookings and cancellations

Booking states: **Requested → Confirmed → Completed**, or **Cancelled**, and
**In dispute** when the traveller reports a problem.

- A traveller books a listing, and the vendor confirms or declines.
- A booking made by accepting an offer starts as **Confirmed**, because the vendor
  already agreed to the price.
- **Finishing a trip:**
  - After the end date, the vendor marks the trip **done**, and the traveller confirms
    "Yes, the trip is completed". The traveller may also confirm without the vendor.
  - If the traveller does not answer, the booking completes on its own **7 days** after
    the vendor's mark.
  - The traveller can then leave **one review per booking**.
- **Report a problem:**
  - After the vendor marks the trip done, and until it completes, the traveller can report
    a problem instead of confirming. They write what went wrong, in 20 to 500 characters.
  - The booking goes to **In dispute** and does **not** complete on its own.
  - The vendor, the traveller and staff are told.
  - Staff open it under **Admin → Problems reported**. They see the trip, both people and
    every message between them, including photos and PDFs.
  - Staff resolve it as **completed** (the traveller can then review) or **cancelled**
    (cancelled by Pahar Safar), with a note. Both sides get the note.
  - Moderators and admins have this permission (`disputes.manage`).
- Hidden reviews are removed from the listing and its rating, but kept on record.
- Phone numbers are shared only after a booking is confirmed.

Code: `src/actions/booking.ts`, rules in `src/lib/booking-done.ts` and
`src/lib/disputes.ts`, database work in `src/lib/booking-done-service.ts` and
`src/lib/dispute-service.ts`.

---

## 10. Trip requests and offers (the bidding system)

This is the core of the app: a traveller describes their trip, and vendors bid on it.

### Posting a request

There are two kinds of request:

- **One service:** for example, a hotel in Hunza or a jeep in Skardu. It has a
  category, a city, dates, number of people, an optional budget and a note.
- **Complete tour:** one request for a whole trip. It has up to 6 places in order, the
  services wanted (hotels, transport, guide), a hotel level (budget, standard, comfort
  or luxury), up to 30 days, the number of people, a budget and a note.

The note must not include phone numbers, emails or links. Contact details are shared
only after the traveller accepts an offer, which keeps the booking and the review on
the site (see [Contact details before a booking](#5-signing-up-and-security)).

In the app, posting works like writing a social media post. The traveller writes about
the trip, then fills a few short rows: where, when, people, what they need, and phone.
The app chooses the kind of request by itself: one service in one place makes a
one-service request, and anything more makes a complete tour.

### Who sees it

Approved vendors get notified when either of these is true:

- they have a live listing in that city and category, or
- their business type answers that kind of request:

| Business type | Answers |
| --- | --- |
| Hotel | Stays |
| Transport company, driver | Transport |
| Guide | Guides, complete tours |
| Tour operator | Guides, transport, complete tours |
| Travel agency | Everything |

### Sending an offer

Each vendor sends **one** offer per request:

- a total price (Rs 500 to Rs 5,000,000)
- a message of up to 600 characters
- the listing it is for, or a "custom offer" with no listing
- **complete tours only:** a day-by-day plan, typed, as a PDF, or both (see [PDF plans](#13-pdf-day-by-day-plans))

Offers made without a listing are stored on a hidden "custom trips" listing. That
listing never appears in search or counts towards the listing limit.

Vendors cannot see each other's offers. A request takes at most 8 active offers. A
vendor can change their offer, or withdraw it and send it again, while the request is
open. Questions before offering now go in the [chat](#12-chat).

### Comparing and accepting

The traveller sees each offer with its price, the vendor's level, rating and response
time, the note, and the plan. The cheapest offer is shown first. Accepting one creates
a confirmed booking, declines the other offers (their vendors are told), and gives the
chosen vendor the traveller's phone number.

### Timing

- A one-service request takes offers for **72 hours**, and a complete tour for **120
  hours**, or until the trip starts if that comes first.
- The traveller can still accept an existing offer until the trip starts.
- The traveller can close a request at any time.
- Each request shows a "typical price" range, worked out from the starting prices of
  similar live listings, so both sides can see whether the budget is realistic.

Rules: `src/lib/trip-requests.ts`. All server logic: `src/lib/trip-request-service.ts`,
which the website (`src/actions/trip-request.ts`) and the app (`/api/mobile`) both use.

---

## 11. Daily limits

Daily limits stop spam and keep quality high. A "day" means the Pakistan calendar day,
so limits reset at **midnight Pakistan time**.

**Travellers**

- Up to **5 new requests per day**.
- Until their identity check is approved, **1 open request** at a time. Once it is
  approved, **3**.
- Both the website and the app show the limit *before* the traveller starts writing,
  so they never lose a post they have typed.

**Vendors**

- New offers per day by level: **New 10, Verified 30, Top rated no limit**.
- Only a *first* offer on a request counts. Changing an offer, or sending it again after
  withdrawing it, does not.
- Vendors see "8 of 10 new offers left today". When they run out, they see: "You have
  sent all 10 new offers your level (New vendor) allows today. You can send more
  tomorrow. Verified vendors can send 30 a day."

**Chat** (see the next section)

- Before sending a price, a vendor can send **3 messages** until the traveller replies.
- A vendor can start **20 new chats per day** without an offer.
- Anyone can send at most **30 messages per minute**.

The server enforces every limit, so a modified app cannot get around them. To change a
number, edit the constants at the top of `src/lib/trip-requests.ts` or
`src/lib/chat-rules.ts`.

---

## 12. Chat

There are three kinds of conversation:

| Kind | Between | Starts from |
| --- | --- | --- |
| **Trip request** | The traveller and one vendor, about one request | "Message the traveller" (vendor), or "Message [vendor]" on an offer (traveller) |
| **Booking** | The traveller and the vendor of a booking | The booking page |
| **Team** | A company and a team member | The team page |

Older chats about a single offer still open, but new ones use the trip request chat.

**Trip request chats**

- Each traveller and vendor pair has **one** chat per request. It covers questions
  before the price, negotiation after it, and planning once the trip is booked.
- The top of the chat always shows the trip: title, dates, number of people, budget,
  and the vendor's offer and its status. Tapping it opens the request.
- A vendor can start one on any open request they are allowed to offer on. A traveller
  can start one with any vendor who has sent an offer.
- An empty chat does not appear in the other person's inbox until someone writes.

**Rules for every chat**

- Phone numbers, emails and links are blocked until the booking is confirmed, and each
  blocked message is logged for staff (see [section 5](#5-signing-up-and-security)).
- Up to 2,000 characters per message.
- On the website: up to 3 photos or PDFs per message. In the app, files show by name,
  and you open them on the website.
- Messages arrive instantly when Pusher is set up (see [Settings](#22-settings-environment-variables)).
  Without Pusher, an open chat checks for new ones every few seconds. The app checks
  every 4 seconds.
- An unread count shows on the website and on the app's Messages tab.
- The other person gets one notification per burst of messages, not one per message.

Code:

- **Who is in a chat and what it is about:** `src/lib/chat.ts`
- **Sending messages, shared by the website and the app:** `src/lib/chat-service.ts`
- **Message and spam rules:** `src/lib/chat-rules.ts`

---

## 13. PDF day-by-day plans

On complete tours, a vendor's offer must include a day-by-day plan. The vendor can:

- type it: one line per day, at least 30 characters
- attach a **PDF** (one file, up to 5 MB), for example a brochure they already have
- or do both

**Privacy**

- Only the traveller who posted the request and the vendor who sent the offer can open
  the PDF. Other vendors cannot.
- On the website, it opens from the offer as "Day-by-day plan (PDF): name.pdf".
- In the app, it opens in the phone's PDF viewer through a signed link that works for
  one hour and only for that person.

**Changing it**

- The vendor can replace or remove the PDF until the offer is booked.
- A replaced or removed PDF is deleted from storage.

**Checks**

- Files are checked to be real PDFs, not just files named `.pdf`.

> **Known limit:** the app cannot read inside a PDF to find phone numbers, so a vendor
> could put one there. The upload form asks them not to.

Code: `src/lib/itinerary-file.ts` and `src/app/api/offers/[id]/itinerary/route.ts`.

---

## 14. After an offer is accepted

Once the traveller books an offer, nothing about the bidding changes any more:

| Who | What happens |
| --- | --- |
| **Booked vendor** | The offer is locked: no new price, no plan or PDF changes, no withdrawing. Their chat stays open, and phone numbers can now be shared in it. |
| **Vendors not chosen** | Their offers are marked "Not chosen". They cannot offer again, and their chats become read-only. |
| **Vendors who never offered** | They cannot send an offer or start a chat. |
| **The request** | Marked "Booked". It takes no new offers. |

The server enforces all of this, on the website and in the app.

---

## 15. Notifications

Every event appears in the bell inside the website, at `/notifications`. For example:

- a new request that matches a vendor
- a new or changed offer
- an offer accepted or not chosen
- a booking confirmed or cancelled
- a new message
- an identity check approved or rejected
- a warning about the vendor's cancellation record

Each event is also sent outside the site, by **both** WhatsApp and email:

- **Email** goes to the person's email address when `SMTP_URL` and `EMAIL_FROM` are set.
  Each event has its own subject, for example *Booking accepted: "Stone guest house"*.
- **WhatsApp** goes to the person's phone number (for a booking, the phone given on the
  booking) when `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID` are set. Each event has its own
  template, for example `pahar_booking_accepted`. Every template must be approved by Meta
  first: the texts to submit, in English and Roman Urdu, are in
  [whatsapp-templates.md](whatsapp-templates.md). `WHATSAPP_LANGUAGE` chooses which version is
  sent: `en` (default) or `ur`. With `ur`, an event whose Urdu version Meta has not
  approved yet goes out in English.
- Nothing is sent outside the site when the person turned off "Send me updates by
  WhatsApp and email" in their account settings.
- One channel failing does not stop the other. The result is stored on the notification:
  `deliveryStatus` starts as `NONE`, then becomes `SENT`, `PARTIAL` (one of the two
  failed), `FAILED` or `SKIPPED` (nothing to send, or updates turned off),
  `deliveryChannel` lists what was tried (`WHATSAPP,EMAIL`) and `deliveryError` says why a
  send failed. Failed sends are not retried.

To change a text: edit `src/lib/whatsapp-templates.ts`, run `npm run templates:doc` to
update `docs/whatsapp-templates.md` (a test fails until you do), and submit the changed
WhatsApp template to Meta again before releasing it.

Code: `src/lib/notifications.ts` (sending), `src/lib/whatsapp-templates.ts` (subjects
and templates).

---

## 16. Admin console

Staff work at `/admin`, in a sidebar layout:

| Section | What it does |
| --- | --- |
| Overview | Queues waiting for action, plus key numbers |
| Analytics | The whole marketplace: bookings, revenue, requests, conversion (admins only) |
| Identity checks | Review KYC documents; warns about ID numbers used twice |
| Vendors | Approve, suspend, see the level and cancellation record |
| Listings | Approve or reject, take offline |
| Bookings | View, and cancel (admins only) |
| Trip requests | View, and close |
| Problems reported | Disputes about a trip marked done: read the chat, resolve |
| Reports | Reports about listings and vendor profiles: read, close with a note |
| Reviews | Hide or restore |
| Users | Roles, unlock, suspend, delete; blocked contact details per person |
| Blog | Write and publish articles |

**How it works**

- Every list is a table with status tabs, search and row actions, and every record has
  a detail page.
- Steps that affect someone (reject, suspend, cancel, close) ask for a reason, and the
  person is shown it.
- Records with history cannot be deleted. Suspend them or take them offline instead.
- A suspended account is signed out everywhere and cannot sign in again.
- Admins cannot suspend or delete themselves or another admin.

**Reports about listings and vendors**

- **Who:** anyone signed in, except the vendor themselves and anyone on the vendor's team
  (a company and its active members, either way round; they see no buttons, and the server
  refuses them too). On every listing page, under
  "About the vendor", there are two buttons: **Report this listing** and **Report this
  vendor** (the vendor's profile is that card). Signed-out visitors see "Sign in to report".
  In the app, each offer has **Report this vendor**.
- **What they send:** a reason (a scam, asks to pay or talk outside Pahar Safar, fake or
  misleading, rude or inappropriate, a safety risk, something else) and what happened, in
  20 to 500 characters.
- **Limits:** one open report per person on the same listing or vendor (a second one just
  says "You already reported this"), and 5 reports a day per person. The vendor is **not**
  told about a report or who sent it.
- **Notifications:** the reporter gets a thank-you; every moderator and admin gets "X
  reported Y", which links to the report.
- **Admin → Reports** (permission `reports.manage`, moderators and admins) has Open and
  Closed tabs, search, and a count of open reports in the menu. The report page shows what
  they wrote, the vendor (with links to the listing and vendor admin pages, where staff
  hide a listing or suspend a vendor), the reporter, and every other report on the same
  vendor.
- **Closing:** "Close: action taken" or "Close: no action", with a note of 10 to 500
  characters. The reporter gets the note, so keep the vendor's private details out of it.
  A report closes once.
- **Reports are kept:** an account that was reported, or that sent a report, counts as
  having history, so **Delete** on Admin → Users refuses it (suspend instead). Deleting a
  listing keeps its reports on the vendor. Self-deleted accounts keep their reports as
  "Deleted user".
- Code: rules and tests in `src/lib/reports.ts`, database work in
  `src/lib/report-service.ts`, the buttons in `src/components/report-buttons.tsx`, the app
  route `POST /api/mobile/reports`.

Vendors have their own analytics at `/vendor/analytics`, for their own listings only:
how often they were shown and clicked, booking requests, booking value, click rate and
acceptance rate.

---

## 17. Blog

Admins write articles at `/admin/blog`.

- A draft needs only a title.
- Publishing also needs a summary, at least 300 characters of text, a cover image and
  an image description.
- A published article keeps its address, so existing links keep working. Only drafts
  can be deleted.

Public pages:

- `/blog`
- `/blog/topic/<topic>`
- `/blog/<address>`
- an RSS feed at `/blog/feed.xml`

Run `npm run db:seed:blog` to add the sample articles.

---

## 18. The mobile app

The app lives in `mobile/`. It is built with Expo SDK 58 and Expo Router, and it is
deliberately simple: big buttons, short words and few steps. It talks to the website
through `/api/mobile`, so the website must be running.

### Screens

**Tabs**

| Tab | Traveller | Vendor |
| --- | --- | --- |
| **My trips / Find work** | Your requests and how many offers each has | Open requests you can offer on, and your offers |
| **Post a trip** | Write a post about your trip, then fill a few short rows | (hidden) |
| **Messages** | All chats, newest first, with an unread badge on the tab | Same |
| **Account** | Name, identity check status, sign out, delete account | Business name, level, approval status, sign out, delete account |

**Other screens**

| Screen | What it shows |
| --- | --- |
| **Request** | **Traveller:** the trip, the offers (cheapest first) with "Book this offer", "Message [vendor]" and the PDF plan, plus "Close request". **Vendor:** the trip, your offer, "Send your price", "Message the traveller", and how many offers you have left today. |
| **Offer form** | Price, which listing, message, the day-by-day plan, and "Attach a PDF plan" |
| **Chat** | The trip card at the top, message bubbles, and a message box. It checks for new messages every 4 seconds. |
| **Delete account** | What is removed and what stays, anything still in the way, then password and `DELETE` |
| **Report** | From an offer: pick what is wrong, write what happened, send |

### Sign-in

- The app signs in with the same email and password as the website.
- It gets a token that lasts 60 days, stored securely on the phone. The server keeps
  only a hash of the token.
- Signing out ends that token.
- New accounts and identity checks are made on the website for now.
- Admins and moderators cannot sign in to the app; it tells them to use the website, which
  asks for their two-step code.

### Where to change the app

| What | Where |
| --- | --- |
| Screens | `mobile/src/app/` |
| Shared pieces (buttons, cards, fields) | `mobile/src/components/ui.tsx` |
| Colours, the same as the website | `mobile/src/components/theme.ts` |
| Talking to the server | `mobile/src/lib/api.ts`, `mobile/src/lib/session.tsx` |
| Data shapes | `mobile/src/lib/types.ts` |

Checks: `cd mobile && npx tsc --noEmit && npx expo lint`.

Rules belong on the server, in `src/lib/`, not in the app. The app shows what the
server says.

---

## 19. Mobile API reference

Every call except sign-in sends the header `Authorization: Bearer <token>`.

- **Errors** come back as `{ error, fieldErrors? }`, using the same messages as the website.
- **Status codes:**
  - **401:** the app shows sign-in again
  - **403:** not allowed
  - **404:** not found, or not yours
  - **409:** a rule refused it
  - **422:** the form has mistakes

Only `/api/mobile/*` allows cross-origin calls.

| Method and path | What it does |
| --- | --- |
| `POST /login` | `{ identifier, password }` → `{ token, user }` |
| `POST /logout` | Ends this token |
| `GET /me` | The signed-in person |
| `GET /account/delete` | `{ blocker, confirmWord, intro, removed[], kept[] }` for the delete screen |
| `POST /account/delete` | `{ password, confirm }` deletes the account; every token ends |
| `GET /reports` | The report reasons with their labels, and the length limits |
| `POST /reports` | `{ target: "LISTING" \| "VENDOR", id, category, details }` sends a report |
| `GET /options` | Categories, cities, services, limits, and whether posting is blocked today |
| `GET /requests` | Traveller: their requests. Vendor: open requests they can offer on |
| `POST /requests` | Post a trip request |
| `GET /requests/:id` | The request as the traveller or the vendor sees it |
| `POST /requests/:id/close` | Traveller closes the request |
| `POST /requests/:id/offer` | Vendor sends or changes an offer. JSON, or multipart with `itineraryPdf` |
| `POST /requests/:id/questions` | (older app versions) vendor question |
| `POST /questions/:id/answer` | Traveller answers an older question |
| `POST /offers/:id/accept` | Traveller books an offer |
| `POST /offers/:id/withdraw` | Vendor withdraws an offer |
| `GET /chats` | Inbox: `{ unread, chats[] }` |
| `POST /chats/start` | `{ requestId, vendorId? }` → `{ id }`: opens or starts the trip request chat |
| `GET /chats/:id?after=<time>` | The chat (with `about`, the trip) and messages, all or only newer ones |
| `POST /chats/:id` | `{ body }` sends a message |

The PDF plan is served at `GET /api/offers/:id/itinerary`, to a website session or a
signed link.

---

## 20. How the code is organised

```
src/
  app/
    (site)/        public pages: home, search, listing, blog, sign-in, sign-up
    (dashboard)/   signed-in pages: /account, /requests, /messages, /vendor/...
    admin/         admin console
    api/           JSON routes: auth, chat, mobile app, PDF plans, realtime
  actions/         server actions (the website's forms) - thin wrappers
  lib/             all rules and database logic; *.test.ts are the unit tests
  components/      shared UI
mobile/            the Expo app
prisma/            schema.prisma, migrations/, seed.ts
storage/           uploaded files in development (public/ and private/)
scripts/           build helpers
```

**One set of rules.** The rules for trip requests, offers, chat and limits live in
`src/lib/`. Website server actions and `/api/mobile` routes both call the same
functions, for example `sendOfferFor`, `createRequestFor` and `sendMessageFor`. Change
a rule there, and it changes on both.

**Important files**

| What | Where |
| --- | --- |
| All text on the site (the place to add Urdu later) | `src/lib/strings.ts` |
| Trip request rules and limits | `src/lib/trip-requests.ts` |
| Trip request and offer logic | `src/lib/trip-request-service.ts` |
| Chat | `src/lib/chat.ts`, `chat-service.ts`, `chat-rules.ts` |
| Vendor levels and cancellations | `src/lib/vendor-rules.ts`, `cancellations.ts` |
| Ranking and Top rated | `src/lib/ranking.ts` |
| Roles and permissions | `src/lib/permissions.ts` |
| Category fields and documents | `src/lib/categories.ts` |
| File storage (swap for cloud storage later) | `src/lib/storage.ts` |
| PDF plans | `src/lib/itinerary-file.ts` |
| Mobile API helpers and payloads | `src/lib/mobile-api.ts`, `mobile-session.ts` |
| Realtime chat (Pusher) | `src/lib/realtime.ts` |
| Notifications | `src/lib/notifications.ts`, `whatsapp-templates.ts`, `mail.ts` |
| Accent colour | `src/app/globals.css` |

**Tech stack**

- **Website:** Next.js 16 (App Router), React 19, Tailwind CSS 4, NextAuth 5
- **Database:** Prisma 6 on MySQL 8
- **Realtime chat:** Pusher
- **Mobile:** Expo SDK 58

> This Next.js version differs from older ones. Read the guides in
> `node_modules/next/dist/docs/` before changing Next.js code (see `AGENTS.md`).

---

## 21. Database

The schema is `prisma/schema.prisma`.

**Main tables**

| Area | Tables |
| --- | --- |
| People and sign-in | User, AuthToken, MobileSession, RateLimit |
| Identity and vendors | Kyc, KycDocument, Vendor, VendorDocument, Membership (teams) |
| Catalogue | Location, Category, Listing, Package, ListingDailyStat |
| Trips | Booking, Review |
| Bidding | TripRequest, Offer (with `itinerary` and `itineraryFile`), RequestQuestion |
| Chat | Conversation (kinds: BOOKING, OFFER, TEAM, REQUEST), ConversationMember, Message |
| Other | Notification, Post (blog) |

**Migrations,** in `prisma/migrations/`:

| Migration | What it added |
| --- | --- |
| 0001–0003 | The base tables, limits, cancellations and chat |
| 0004 | When a booking was cancelled |
| 0005 | Complete tours and questions |
| 0006 | Mobile sign-in sessions |
| 0007 | Trip request chats |
| 0008 | PDF day-by-day plans on offers |
| 0009 | When the vendor marked a trip done |
| 0010 | An index for the 7-day auto-complete |
| 0011 | Reported problems: the "In dispute" state and the Dispute table |
| 0012 | Two-step sign-in for staff: the app key on User and the BackupCode table |
| 0013 | Blocked contact details: the ContactBlock table |
| 0014 | Account deletion: `User.deletedAt` |
| 0015 | Reports about listings and vendors: the Report table |

**Making a schema change**

1. Edit `schema.prisma`.
2. Add a migration folder with the SQL.
3. Run `npm run db:migrate`.
4. Restart `npm run dev`, so it loads the new database client.

Tags, photos and languages are stored as JSON lists, because MySQL has no list columns.

---

## 22. Settings (environment variables)

The settings go in `.env`, which is not in git. `.env.example` lists them all.

| Name | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Yes | MySQL connection |
| `AUTH_SECRET` | Yes | Random secret for sessions, signed links and the staff two-step keys (`openssl rand -base64 32`). Changing it signs everyone out and breaks staff two-step sign-in |
| `AUTH_TRUST_HOST` | Yes | `true` |
| `NEXT_PUBLIC_SITE_URL` | Yes | The real domain in production |
| `STORAGE_DIR` | Yes | Upload folder; in production, an absolute path outside the app |
| `SMTP_URL`, `EMAIL_FROM` | In production | Email for confirmations, password resets and notifications |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` | Optional | WhatsApp notifications (templates must be approved by Meta first, see `docs/whatsapp-templates.md`) |
| `WHATSAPP_LANGUAGE` | Optional | `en` (default) or `ur`: which approved version of each WhatsApp template is sent |
| `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | Optional | Instant chat |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Once | Used by `npm run db:setup` to create the first admin |

In the app, `mobile/.env.local` sets `EXPO_PUBLIC_API_URL`, the website's address.

> Keep secrets out of git and out of the app. The Pusher secret, and any future AI key
> (`ANTHROPIC_API_KEY`), belong only in the server's `.env`.

---

## 23. Testing

**Built-in checks**

```bash
npm run lint      # type check of the website
npm test          # unit tests (73): rules for limits, chat, PDFs, permissions, ranking...
npm run build     # production build
cd mobile && npx tsc --noEmit && npx expo lint   # the app
```

**End-to-end runs**

These scripts drive a real browser or the mobile API against the running dev server.
They were run for each feature, and each one removes the data it creates:

| Run | Result |
| --- | --- |
| Website complete-tour flow (post, chat, PDF offer, booking, locking) | 37/37 |
| Mobile API | 29 checks |
| Chat | 20 checks |
| PDF plans | 17/17 |
| Locking after acceptance | 14/14 |
| Daily limits | 8/8 |
| Forms | 23/23 |

The unit tests, in `src/lib/*.test.ts`, are the ones to keep running before every change.

---

## 24. Deploying

See [DEPLOY.md](../DEPLOY.md) for the Hostinger steps.

### Before the first release

Hostinger now builds the site from the **`production`** branch, not `main`. Merging into
`main` does not change the live site; only **Actions → Release to production** does. Until
that first release, the live site keeps running its old code, and the database on
production has not had the newer migrations yet.

Do these in order, once, right before the first release:

1. **Back up the production database and check that the backup opens.** Use step 1 of the
   checklist below.
2. **Set `NEXT_PUBLIC_SITE_URL` to the real production domain on Hostinger.** In hPanel,
   open your website → the Node.js app → **Environment variables**. Add or edit
   `NEXT_PUBLIC_SITE_URL` with the full address, for example `https://paharsafar.com`
   (with `https://`, no `/` at the end), and save. It is read when the site is built, so it
   must be set before the release in step 4. Links, sitemaps and emails use it, and it is
   the one domain whose links are allowed in listings and chat. If it is missing, they point
   to `localhost`; if it has no `https://`, no link is allowed at all.
3. **Run migrations 0009 to 0015 on production:**
   `DATABASE_URL="<live database>" npm run db:migrate`. This applies, in order:
   - `0009_booking_vendor_done`: the `Booking.vendorDoneAt` column.
   - `0010_booking_auto_complete_index`: an index for trips that complete on their own.
   - `0011_booking_disputes`: the `DISPUTED` booking status and the `Dispute` table, for
     Report a problem.
   - `0012_staff_two_factor`: three columns on `User` and the `BackupCode` table, for staff
     two-step sign-in.
   - `0013_contact_blocks`: the `ContactBlock` table, the log of blocked contact details.
   - `0014_account_deletion`: the `User.deletedAt` column, set when someone deletes their
     account.
   - `0015_reports`: the `Report` table, for reports about listings and vendors.
   - Any newer migration in `prisma/migrations/` merged after this list was written.
   All of them only add things, so they are safe while the old code is still running.
   Check with `DATABASE_URL="<live database>" npx prisma migrate status`: it must say the
   database schema is up to date.
4. **Release:** on GitHub, **Actions → Release to production → Run workflow** on `main`,
   tick both boxes, and run it. It checks that CI passed, then moves `production` to the
   latest `main` (it creates the branch the first time), and Hostinger builds from it.
   With `CHECK_MIGRATIONS=1` set in hPanel, the build stops if a migration is still pending.
5. **Smoke test**, as in step 4 below, and also: as a traveller, report a problem on a trip the
   vendor marked done; as an admin, see it under **Problems reported**. Open a listing and
   check that its links and the page address use the real domain, not `localhost`.
6. **Every admin and moderator sets up two-step sign-in** at their first sign-in after the
   release. Do yours first, and keep your backup codes somewhere safe off the computer.
7. **WhatsApp templates (only if you use WhatsApp).** Each event now has its own template.
   Submit all of them from [whatsapp-templates.md](whatsapp-templates.md) in WhatsApp
   Manager. Until one is approved, that event's WhatsApp sends fail (email still goes). The
   old single template and `WHATSAPP_TEMPLATE` are no longer used: you can delete that
   variable in hPanel. Set `WHATSAPP_LANGUAGE=ur` there only once the Roman Urdu versions
   are approved.

### Deploy checklist (every release after that)

The live site changes only when you run **Actions → Release to production**. Merging a pull
request into `main` does not deploy. So the database steps come **before** the release.

1. **Back up the production database, and check that the backup opens.**
   - In hPanel, go to **Databases → phpMyAdmin**, open the database, then **Export → Quick → SQL →
     Export**. Or, from your computer (your IP must be allowed under **Remote MySQL**):
     `mysqldump --single-transaction --no-tablespaces -h HOST -u USER -p DATABASE > backup-YYYY-MM-DD.sql`
   - Check the file. It should not be empty, and its last line should say `-- Dump completed`.
   - Prove it opens: load it into a scratch database on your computer, then count the tables:
     ```bash
     mysql -uroot --socket="$HOME/.pahar-safar/mysql.sock" -e "CREATE DATABASE restore_test"
     mysql -uroot --socket="$HOME/.pahar-safar/mysql.sock" restore_test < backup-YYYY-MM-DD.sql
     mysql -uroot --socket="$HOME/.pahar-safar/mysql.sock" -e "SHOW TABLES FROM restore_test; DROP DATABASE restore_test"
     ```
   - Keep the file somewhere safe, off the server.
2. **Run the migrations on production:**
   `DATABASE_URL="<live database>" npm run db:migrate`. It applies only the migrations the
   live database does not have yet. Read each new folder in `prisma/migrations/` first: a
   migration that only adds things is safe while the old code is still running; one that
   renames or drops something needs a plan.
3. **Deploy the new code:** run **Actions → Release to production** on `main`, with both
   boxes ticked. Hostinger rebuilds from `production` and restarts by itself. Watch the build
   in hPanel until it finishes.
4. **Smoke test on the live site:**
   - Sign in as a **traveller**, a **vendor** and an **admin**. Each lands on their dashboard.
   - As staff, open **Admin → Identity checks** and open a KYC document. It shows, and opens in
     its own sandboxed viewer.
   - As a traveller, **post a trip request**. As a vendor who matches it, **send an offer**.
     The traveller sees "Offer sent" on it.
   - If anything fails, restore the backup from step 1 and redeploy the previous commit.

**Website**

1. Create the MySQL database.
2. Run `npm run db:migrate` and `npm run db:setup` against it.
3. Set the environment variables.
4. Upload the build.

**Mobile app**

1. Point `EXPO_PUBLIC_API_URL` at the live domain (`https://…`).
2. Build with EAS (`eas build`).
3. Publish to the App Store and Play Store.

Store publishing still needs an app icon, a splash screen, a privacy policy, and an
in-app "delete my account" option. These are planned in [What comes next](#26-what-comes-next).

---

## 25. History: what was built, in order

This work was merged into `main` in
[pull request #2](https://github.com/Showkiip/pahar-safar/pull/2).

| # | Commit | What it added |
| --- | --- | --- |
| 1 | `ecee3d4` | The marketplace MVP: search, listings, bookings and reviews |
| 2 | `42c3759` | Trip requests: travellers post a trip, vendors send offers |
| 3 | `fb04a1c` | Account types, identity checks for everyone, teams, Hostinger setup |
| 4 | `6b82e9f` | Database moved from PostgreSQL to MySQL (Hostinger) |
| 5 | `00aaab5` | Secure sign-up and sign-in, password reset, dashboards, roles |
| 6 | `e996bed` | Admin console with sidebar and analytics |
| 7 | `d84c45d` | Admin tables with view, edit, delete, approve and reject |
| 8 | `164e15c` | Sidebar dashboards for travellers and vendors |
| 9 | `771736b` | Listing limits by level, cancellation penalties, chat with Pusher |
| 10 | `68cc1b6` | Fixes from a QA pass on phones |
| 11 | `0503dc1` | 16px chat text so iPhones do not zoom |
| 12 | `5aa59d5` | Clearer listing form, team form and package names |
| 13 | `aa9a3a4` | Complete-tour requests, vendor questions, offers without a listing |
| 14 | `69a94d1` | **The mobile app** for trip requests and bids |
| 15 | `4064f50` | "Post a trip" in the app works like writing a post |
| 16 | `4f6ec4d` | Daily limits for requests and offers |
| 17 | `5f39045` | Trip request chat, PDF day-by-day plans, the app's Messages tab, locking after acceptance |

---

## 26. What comes next

### Phase 1 launch plan for the app (agreed, not built yet)

The final tabs will be **Explore, Trips, Post, Messages, Account**.

1. **Explore:** listings and vendor profiles in the app, saved favourites, WhatsApp
   sharing, and "Get a price from this vendor".
2. **Push notifications** for new offers and messages; sign-up and the identity check
   inside the app; a bookings tab; delete account.
3. Reviews in the app, the app icon and splash screen, and store builds.
4. Admin tools.

### AI (later)

- **Free-text posts:** travellers write their trip as plain text, and Claude turns it
  into the request fields. The traveller checks the fields before posting.
- **AI assistants:**
  - a trip planner for travellers
  - an offer and reply helper for vendors
  - an operations helper for staff (spotting spam and fraud)
  - marketing content

  Each one suggests, and a person approves.
- **What it needs:** an account at console.anthropic.com with credits. This is
  separate from a Claude.ai subscription. The key goes in the server's `.env` only,
  with a monthly spend limit.

---

## 27. Troubleshooting

| Problem | Fix |
| --- | --- |
| Website: "Invalid value for argument kind" or other errors after a schema change | Restart `npm run dev`, so it loads the new database client |
| App: "No connection" when signing in | The phone cannot reach the website. Use the Mac's Wi-Fi IP in `mobile/.env.local`, check the website is running on port 3000, and allow Node through the Mac firewall |
| Phone cannot open the app | Same Wi-Fi as the Mac; start Expo yourself to see the QR code; or open `exp://<Mac IP>:8090` in Safari |
| Expo Go says "incompatible SDK" | Update Expo Go from the store |
| Port 8090 already in use | Another Expo is running. Stop it first, and never stop the one on 8081 |
| Email links do not arrive in development | Expected: without `SMTP_URL`, the link is shown on the page |
| A vendor cannot send offers | Check their identity check is approved, the request is open, they have offers left today, and their listing or business type matches |
| A staff member lost their phone | Another admin: **Admin → Users → the person → Reset two-step sign-in**. The only admin: `node scripts/reset-two-factor.mjs` (section 5) |
| A staff member's codes are always "not right" | The phone's clock is off. Turn on automatic date and time on the phone |
| A traveller cannot post | Check the email is confirmed, the identity check is submitted, and they are within the daily and open-request limits. The screen says which one applies |
