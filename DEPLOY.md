# Deploying to Hostinger

This puts the site on a Hostinger **Business** (or Cloud) plan. Hostinger runs the app
and the MySQL database, so everything is on one plan.

Do the steps in order. Steps 1 and 2 run once.

## 1. Create the MySQL database

In hPanel, open your website's **Databases** section:

1. Create a new MySQL database and user. Hostinger adds a prefix, so the names look like
   `u123456789_pahar` and `u123456789_admin`. Use a strong password and note it down.
2. Note the database **host** that hPanel shows for it.
3. Open **Remote MySQL** and allow your computer's IP address, so you can create the
   tables from your computer in step 2. You can remove it again afterwards.

Your `DATABASE_URL` is then:

```
mysql://USER:PASSWORD@HOST:3306/DATABASE?connection_limit=5
```

If the password contains characters such as `@`, `#`, `/` or `:`, write them
URL-encoded (`@` becomes `%40`, `#` becomes `%23`), or choose a password without them.
`connection_limit=5` keeps the app within shared-hosting connection limits.

## 2. Create the tables and the admin account (from your computer)

Hostinger cannot run npm commands over SSH, so run these on your own computer, in this
folder, against the Hostinger database:

```bash
export DATABASE_URL="mysql://u123456789_admin:PASSWORD@HOST:3306/u123456789_pahar"
npm run db:migrate          # creates the tables
ADMIN_EMAIL="you@yourdomain.com" ADMIN_PASSWORD="a long password, 12+ characters" npm run db:setup
```

`db:setup` adds the services (stays, jeeps, guides) and places (Hunza, Skardu, Fairy
Meadows, Astore), and creates the admin. It adds no sample data and is safe to run
again. Never run `db:seed` against the live database: it is for local testing only and
refuses to.

## 3. Create the web app on Hostinger

In hPanel:

1. **Websites** → **Create site** → **Web App**.
2. **Connect a domain**: choose your domain, or **Continue with temporary domain** to
   try it first.
3. **Deploy your web app** → **Import your Git repository** → **Connect with GitHub**,
   authorise, and pick `pahar-safar`. Use the **`production`** branch, not `main`. Hostinger
   redeploys whenever `production` changes, and that happens only when you press **Release
   to production** in GitHub (see "Updating the site later"). Before the first release,
   create the branch once: on GitHub, open the branch menu on the Code tab, type
   `production` and choose **Create branch production from main**.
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
| `DATABASE_URL` | The connection string from step 1. If the app cannot connect with the host from hPanel, try `localhost`, since the app and database are on the same server |
| `AUTH_SECRET` | Run `openssl rand -base64 32` and paste the result |
| `AUTH_TRUST_HOST` | `true` |
| `NEXT_PUBLIC_SITE_URL` | Your real address, e.g. `https://paharsafar.com`, no trailing slash |
| `STORAGE_DIR` | An absolute folder **outside** your domain folder, e.g. `/home/u123456789/pahar-storage` |
| `SMTP_URL` | **Required.** People confirm their email and reset passwords through emailed links. See below |
| `EMAIL_FROM` | e.g. `Pahar Safar <no-reply@paharsafar.com>`, the same mailbox as in `SMTP_URL` |
| `CHECK_MIGRATIONS` | `1`. A safety net: the build stops if the database is missing a migration, so new code does not go live against an old database |

**Email (SMTP).** Your Business plan includes email. In hPanel open **Emails**, create a
mailbox such as `no-reply@yourdomain.com`, then set:

```
SMTP_URL=smtps://no-reply%40yourdomain.com:YOUR_MAILBOX_PASSWORD@smtp.hostinger.com:465
```

Write `@` in the mailbox name as `%40`, and URL-encode any special characters in the
password the same way as for `DATABASE_URL`. Without SMTP, new users cannot confirm their
email, so they cannot book, and nobody can reset a forgotten password. The server log
says `SMTP_URL and EMAIL_FROM are not set` when this is missing. After going live,
sign up once with your own address to check the email arrives (look in spam too).

Optional, to send notifications by WhatsApp: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` and,
for the Roman Urdu texts, `WHATSAPP_LANGUAGE=ur`. Submit the templates in
`docs/whatsapp-templates.md` to Meta and wait for approval first.

**Instant chat (optional).** Chat works without this: an open conversation checks for
new messages every few seconds. For instant delivery, create a free app at
[pusher.com](https://pusher.com) (Channels, pick the cluster nearest your visitors, for
example `ap2` for Mumbai), then add `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET` and
`PUSHER_CLUSTER` from its **App Keys** page and redeploy. The site's security policy
already allows connections to Pusher. Each signed-in visitor with the site open uses one
connection, so check the plan's connection and message limits as traffic grows.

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

Merging into `main` does not change the live site. To release:

1. **Back up** the live database, and check that the backup opens. See the deploy checklist in
   [docs/GUIDE.md](docs/GUIDE.md#24-deploying).
2. **Migrate:** `DATABASE_URL="<live database>" npm run db:migrate` from your computer. Your IP must
   be allowed under **Remote MySQL**. Migrations only add things, so the old code keeps working.
3. **Release:** on GitHub, open **Actions → Release to production → Run workflow**. Tick both boxes
   and press **Run workflow**. It checks that CI passed, then moves `production` to the latest
   `main`, and Hostinger builds and restarts the site.
4. **Smoke test** the live site (checklist step 4).

If you forget step 2, the build stops at `check-migrations` (as long as `CHECK_MIGRATIONS=1`
is set), so the new code does not go live. Run the migration, then press the button again.

## Limits worth knowing on shared hosting

- A request is cut off after 120 seconds.
- The app sleeps when idle, so the first visit after a quiet spell is slower.
- Each uploaded file can be up to 5 MB.
