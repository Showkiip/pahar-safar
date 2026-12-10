# Deploying to Hostinger

This puts the site on a Hostinger **Business** (or Cloud) plan. Business plans run
Node.js apps but [do not offer PostgreSQL](https://www.hostinger.com/support/?p=13753),
so the database runs on [Neon](https://neon.tech) (free to start), and Hostinger runs the app.

Do the steps in order. Steps 1 and 2 run once.

## 1. Create the database on Neon

1. Sign up at neon.tech and create a project. Pick the region closest to Pakistan
   (for example Singapore or Mumbai).
2. On the project dashboard, open **Connect** and copy the connection string with
   **Connection pooling turned off**. It looks like
   `postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`.
   This is your `DATABASE_URL`. Keep it secret.

## 2. Create the tables and the admin account (from your computer)

Hostinger cannot run npm commands over SSH, so run these on your own computer, in this
folder, against the Neon database:

```bash
export DATABASE_URL="postgresql://...neon.tech/neondb?sslmode=require"
npm run db:migrate          # creates the tables
ADMIN_EMAIL="you@yourdomain.com" ADMIN_PASSWORD="a long password, 12+ characters" npm run db:setup
```

`db:setup` adds the services (stays, jeeps, guides) and places (Hunza, Skardu, Fairy
Meadows, Astore), and creates the admin. It adds no sample data and is safe to run
again. Never run `db:seed` against Neon: it is for local testing only and refuses to.

## 3. Create the web app on Hostinger

In hPanel:

1. **Websites** → **Create site** → **Web App**.
2. **Connect a domain**: choose your domain, or **Continue with temporary domain** to
   try it first.
3. **Deploy your web app** → **Import your Git repository** → **Connect with GitHub**,
   authorise, and pick `pahar-safar`. Use the `main` branch. Every push to `main` then
   redeploys the site.
4. **Build and output settings**:
   - Framework preset: **Next.js**
   - Build Node version: **22**
   - Package manager: **npm**
   - Build command: `build`
   - Output directory: `.next`

## 4. Set environment variables

In the same setup screen (or later under **Environment variables**), add:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | The Neon connection string from step 1 |
| `AUTH_SECRET` | Run `openssl rand -base64 32` and paste the result |
| `AUTH_TRUST_HOST` | `true` |
| `NEXT_PUBLIC_SITE_URL` | Your real address, e.g. `https://paharsafar.com`, no trailing slash |
| `STORAGE_DIR` | An absolute folder **outside** your domain folder, e.g. `/home/u123456789/pahar-storage` |

Optional, to send notifications outside the app: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`,
`WHATSAPP_TEMPLATE`, `SMTP_URL`, `EMAIL_FROM` (see `.env.example`).

Your username (the `u123456789` part) is shown in hPanel under the website's details
or in **File Manager**. `NEXT_PUBLIC_SITE_URL` is built into the pages, so after
changing it, redeploy.

Then **Deploy** and watch **Build logs**.

## 5. Check uploads survive a redeploy

Hostinger replaces the app folder on every deploy, which is why uploads go to
`STORAGE_DIR` instead. Its documentation does not say whether folders outside the
domain folder are kept, so check once:

1. Sign in, become a vendor, and upload a listing photo, or submit an identity check.
2. In hPanel, press **Redeploy**.
3. Open the photo again. If it still loads, storage is fine.

If it is gone, uploads need cloud storage (for example Cloudflare R2). Only
`src/lib/storage.ts` would change.

## 6. Go live

- Sign in with the admin account from step 2 and open **Admin**.
- New users verify their identity at **Verify your ID**. Review them under
  **Admin → Identity checks**. Approving a vendor's identity check also approves the
  vendor.
- Turn on SSL for the domain in hPanel if it is not on already.

## Updating the site later

- Code changes: push to `main` and Hostinger redeploys.
- Database changes (a change to `prisma/schema.prisma`): create a migration locally
  with `npx prisma migrate dev --name what-changed`, then run
  `DATABASE_URL="<neon>" npm run db:migrate` **before** pushing.

## Limits worth knowing on shared hosting

- A request is cut off after 120 seconds.
- The app sleeps when idle, so the first visit after a quiet spell is slower.
- Each uploaded file can be up to 5 MB.
