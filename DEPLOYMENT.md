# ChaneelSwap — Deployment Guide

This guide takes you from the project files to a live website with real accounts,
escrow deals, payments, email, file uploads and realtime chat. It is written for a
non-expert owner: follow the steps in order and you will not need to write any code.

**The short version:** ChaneelSwap has two parts — the **website** (this project,
hosted on Vercel) and the **database + logins + file storage** (Supabase). Payments
come from **Stripe** (cards) and/or **NOWPayments** (crypto). Emails come from
**Resend**. Each part is switched on by adding its keys ("environment variables")
to Vercel. Until you add a part's keys, that part simply stays off — nothing breaks.

> **Demo mode:** with no keys at all, the site runs as a demo: sample/testing data
> stored in the visitor's browser, demo logins in the sign-in window. That is the
> current preview. Adding the Supabase keys switches it to the real database.

> **Important hosting note:** cheap shared hosting with cPanel (the kind sold for a
> few dollars a month for WordPress sites) **cannot run this app**. ChaneelSwap is a
> Next.js application and needs a Node.js server. Use **Vercel** (recommended) or a
> **VPS** (see the end of this guide).

---

## Before you start

You will need accounts (free to start) at:

- [supabase.com](https://supabase.com) — database, logins, file storage, realtime chat
- [vercel.com](https://vercel.com) — website hosting
- [github.com](https://github.com) — recommended way to move code to Vercel
- [resend.com](https://resend.com) — transactional email (deal/payout emails)
- [nowpayments.io](https://nowpayments.io) — crypto top-ups (optional but recommended)
- [stripe.com](https://stripe.com) — card top-ups (see the Pakistan note in Step 9)
- Your domain name (you can start on the free `*.vercel.app` address and add it later)

Total time: about 1–2 hours the first time, mostly waiting for DNS and account checks.

---

## Step 1: Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and sign up / sign in.
2. Click **New project**.
3. Give it a name (e.g. `chaneelswap`), choose a strong database password (save it
   somewhere safe — you rarely need it, but do not lose it), and pick the region
   closest to your users.
4. Click **Create new project** and wait a minute or two while it sets up.

## Step 2: Create the database tables (run schema.sql)

1. In your Supabase project, open **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Open the file `supabase/schema.sql` from the project folder in any text editor,
   copy **everything**, and paste it into the SQL Editor.
4. Click **Run**. You should see a success message. This one file creates:
   - all tables (profiles, listings, deals, chats, messages, notifications,
     wallets, ledger, top-ups, withdrawals, settings, …),
   - the security rules (Row Level Security) that protect them,
   - the file-storage buckets (`avatars`, `channel-art`, `kyc-docs`) with their
     access policies,
   - the escrow money function (`ledger_move`) used by the API routes.
5. Optional check: open **Table Editor** — you should see the new tables listed.
6. For an existing deployment, also run any unapplied SQL files in
   `supabase/migrations/` in the SQL Editor. The seller listing cap migration
   serializes concurrent inserts and enforces the 10-listing limit in the database.
6. The file is safe to re-run if you ever update it (it uses "if not exists"
   throughout); it will not delete your data.

## Step 3: Turn on realtime chat

Chat messages update live through Supabase Realtime. Enable it once:

1. In Supabase, go to **Database → Replication** (on newer dashboards:
   **Database → Publications**).
2. Open the `supabase_realtime` publication and switch **on** the tables
   `messages` and `notifications`.
3. Or run these two lines in the SQL Editor instead (run each on its own;
   if you get "already member" errors, it is already on — ignore them):

   ```sql
   alter publication supabase_realtime add table public.messages;
   alter publication supabase_realtime add table public.notifications;
   ```

## Step 4: Set up logins (Auth: email + Google)

1. In Supabase, go to **Authentication → Sign In / Providers** (older dashboards:
   **Authentication → Providers**).
2. **Email** provider: make sure it is enabled. Recommended settings:
   - "Confirm email" **on** (users click a link in their inbox before first login).
   - Minimum password length 6 or more.
3. **Google** provider (optional but recommended):
   1. In [Google Cloud Console](https://console.cloud.google.com), create a project,
      then **APIs & Services → Credentials → Create credentials → OAuth client ID**
      (type: Web application).
   2. Under **Authorized redirect URIs**, add the callback URL Supabase shows on its
      Google provider page — it looks like
      `https://abcdefghij.supabase.co/auth/v1/callback`.
   3. Copy the Google **Client ID** and **Client secret** into the Supabase Google
      provider form and enable it.
4. Go to **Authentication → URL Configuration** and set:
   - **Site URL:** your live site address, e.g. `https://chaneelswap.vercel.app`
     (update it when you connect your own domain).
   - **Redirect URLs:** add your site address and a wildcard version, e.g.
     `https://chaneelswap.vercel.app/**`. Add your custom domain the same way when
     you connect it, plus `http://localhost:3000/**` if you test locally.
   Without these, email-confirmation and Google logins will fail to return to the site.
5. Optional: **Authentication → Emails** lets you edit the confirmation / password
   reset email text and, on paid plans, send them from your own domain via SMTP
   (you can reuse the Resend SMTP details from Step 10). The app's own deal/payout
   emails are separate and already branded.

## Step 5: Check the storage buckets

`schema.sql` already created them, but verify once:

1. In Supabase, open **Storage**. You should see three buckets:
   - `avatars` — **public** (profile pictures)
   - `channel-art` — **public** (listing artwork + analytics screenshots)
   - `kyc-docs` — **private** (identity documents; only the owner and admins can
     read them, through short-lived signed links)
2. If any bucket is missing, re-run `supabase/schema.sql` (Step 2).
3. Do not make `kyc-docs` public — identity documents must stay private.

## Step 6: Copy your Supabase keys

1. In Supabase, go to **Project Settings → API**.
2. Copy three values:
   - **Project URL** (looks like `https://abcdefghij.supabase.co`)
   - **anon public** key (safe in the browser; RLS protects the data)
   - **service_role** key — this is a **master key**. It goes only into Vercel's
     server-side environment variables (Step 8). Never put it in the website code,
     never share it, never commit it to GitHub.

## Step 7: Put the code on GitHub and deploy on Vercel

1. Sign in at [github.com](https://github.com) and create a new **private**
   repository, e.g. `chaneelswap`.
2. Upload the project: on the repository page choose **uploading an existing file**,
   then drag in the contents of the `chaneelswap-app` folder (or use Git from a
   terminal: `git init`, `git add .`, `git commit`, `git push`).
   Make sure `package.json`, the `app` folder and the `lib` folder are at the
   **top level** of the repository (not inside an extra nested folder).
   Do **not** upload `node_modules`, `.next`, or any filled-in `.env.local`.
3. Sign in at [vercel.com](https://vercel.com) (you can sign in with GitHub).
4. Click **Add New → Project** and import your `chaneelswap` repository.
5. Vercel detects Next.js automatically — leave the build settings as they are.
6. Before clicking Deploy, open **Environment Variables** and add at least the
   Supabase values from the table in Step 8. (You can also deploy first in demo
   mode and add them after; redeploy after adding.)
7. Click **Deploy** and wait for the build (a few minutes). Open the address
   Vercel gives you — the site should load with real sign-up/login.

## Step 8: Environment variables (the full table)

Set these in **Vercel → your project → Settings → Environment Variables**
(Production; add Preview too if you use preview deployments), then redeploy.
For local testing, copy `.env.example` to `.env.local` and fill the same names.
Every variable is optional on its own: a feature stays off (demo/log mode) until
its variables are set, and nothing else breaks.

| Variable | Where to get it | Needed for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | Database, logins, storage, realtime |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon public | Database, logins, storage, realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role (**secret, server only**) | Escrow deals, payments webhooks, cron, welcome email |
| `NEXT_PUBLIC_SITE_URL` | Your live address, no trailing slash, e.g. `https://chaneelswap.vercel.app` | Links in emails, auth redirects, payment return URLs |
| `YOUTUBE_API_KEY` | Google Cloud Console → YouTube Data API v3 → API key (**secret, server only**) | Official YouTube channel name, subscriber, thumbnail and last-upload data |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe → Developers → API keys (`pk_live_…` / `pk_test_…`) | Card top-ups |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys (`sk_live_…` / `sk_test_…`, **secret**) | Card top-ups |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → your endpoint (`whsec_…`, **secret**) | Crediting card top-ups |
| `NOWPAYMENTS_API_KEY` | NOWPayments → Settings → API keys (**secret**) | Crypto top-ups |
| `NOWPAYMENTS_IPN_SECRET` | NOWPayments → Settings → IPN settings (**secret**) | Crediting crypto top-ups |
| `NEXT_PUBLIC_NOWPAYMENTS_PUBLIC_KEY` | NOWPayments → Settings (optional, widget only) | — |
| `RESEND_API_KEY` | Resend → API Keys (`re_…`, **secret**) | Deal/payout/withdrawal emails |
| `EMAIL_FROM` | Your verified Resend domain, e.g. `ChaneelSwap <noreply@yourdomain.com>` | Deal/payout/withdrawal emails |
| `CRON_SECRET` | Make one up: long random string, e.g. run `openssl rand -hex 32` (**secret**) | Hourly deal timers (Step 11) |

Rules: never prefix a secret with `NEXT_PUBLIC_` (that would ship it to browsers),
never commit filled-in values to GitHub, and redeploy after changing any variable.

## Step 9: Payments — Stripe (cards) and NOWPayments (crypto)

How money works: buyers **top up a USD balance** by card or crypto, then buying a
channel holds price + buyer fee in escrow from that balance. Sellers are credited
7 days after a deal completes and withdraw after KYC. Withdrawals are reviewed in
the Admin panel and paid out by you (bank / Payoneer / crypto / refund to the
original top-up card).

### Stripe (card top-ups)

> **Pakistan note:** Stripe does not open accounts for Pakistan-based businesses
> directly — it requires a business entity in a supported country (e.g. a US LLC
> via Stripe Atlas, or a UAE/UK company) with a matching bank account. If you do
> not have one, skip Stripe for now: the site works with NOWPayments crypto
> top-ups plus manual bank/Payoneer withdrawals, and card top-ups can be added
> later the moment an entity exists — no code change needed, just the keys below.
> Merchant-of-record services (Paddle, Lemon Squeezy) are another route some
> marketplaces use, but they are not wired into this code; ask your developer
> before promising card payments to users.

1. Create/activate your Stripe account (business details + bank account).
2. **Developers → API keys:** copy the publishable and secret keys into Vercel
   (`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`).
3. **Developers → Webhooks → Add endpoint:**
   - Endpoint URL: `https://YOUR-DOMAIN/api/payments/stripe/webhook`
   - Events: `checkout.session.completed` (and `checkout.session.expired` if offered)
   - Copy the endpoint's **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`.
4. Redeploy. Card top-up now works: the buyer pays on Stripe's hosted checkout
   page, Stripe calls the webhook, and the balance is credited automatically.
5. Test first with test keys — see the Testing checklist.

### NOWPayments (crypto top-ups)

1. Create an account at [nowpayments.io](https://nowpayments.io) and finish their
   verification. Add the payout wallet(s) where you want to receive crypto.
2. **Settings → API keys:** create a key, copy it into `NOWPAYMENTS_API_KEY`.
3. **Settings → IPN settings:** set the IPN callback URL to
   `https://YOUR-DOMAIN/api/payments/nowpayments/webhook`, generate the **IPN
   secret**, and copy it into `NOWPAYMENTS_IPN_SECRET`.
4. Redeploy. Crypto top-up now works: the buyer gets a NOWPayments invoice,
   pays in crypto, NOWPayments calls the IPN webhook, and the USD balance is
   credited when the payment confirms.
5. Note: the code talks to the live NOWPayments API, so test with a very small
   real amount (their sandbox keys will not work against the live API).

## Step 10: Email — Resend (deal, payout and withdrawal emails)

Without this step, emails run in "log mode" (written to the server log, nothing
sent) and everything else works. With it, users automatically get branded emails
for: welcome, deal created (buyer + seller), seller accepted, invite sent /
inspection started, inspection ending soon, deal completed, payout credited, and
withdrawal requested / approved / paid / rejected, plus dispute opened.

1. Create an account at [resend.com](https://resend.com).
2. **Domains → Add domain:** enter your domain (e.g. `yourdomain.com`). Resend
   shows DNS records to add — usually an **SPF** TXT record, **DKIM** records,
   and optionally a **DMARC** TXT record.
3. Add those records exactly as shown at your domain registrar / DNS host
   (Namecheap, Cloudflare, GoDaddy, …), then click **Verify** in Resend.
   DNS can take minutes to a few hours. Do not skip this: unverified domains
   land in spam or are rejected.
4. **API Keys → Create API key** (sending permission is enough). Copy it into
   `RESEND_API_KEY`.
5. Set `EMAIL_FROM` to an address on the verified domain, e.g.
   `ChaneelSwap <noreply@yourdomain.com>`.
6. Redeploy, then sign up a test account and check the welcome email arrives
   (check spam once; if it lands there, re-check the DNS records).

## Step 11: Hourly deal timers (cron)

The escrow timers — 24-hour seller-invite expiry (auto-cancel + refund), 7-day
inspection auto-complete, inspection-ending reminder emails, service
auto-complete, and payout release 7 days after completion — run from one
endpoint: `GET /api/cron/deals`. It must be called **every hour**.

- The project already contains `vercel.json` scheduling that endpoint daily
  (`0 0 * * *`) so deployments succeed on the free Hobby plan — an hourly
  expression makes every Hobby deployment fail with
  `cron_jobs_limits_reached`. On a Pro plan, change it back to hourly
  (`0 * * * *`). You only need to set `CRON_SECRET` in Vercel (Step 8): Vercel
  Cron automatically sends it as `Authorization: Bearer …`, and the endpoint
  rejects everyone else. Without `CRON_SECRET` (or without Supabase) the
  endpoint answers `503 not_configured` and does nothing — so the schedule is
  safe even on the demo deployment.
- **Plan note:** Vercel's free Hobby plan limits cron frequency (daily). Hourly
  cron needs a Pro plan. On Hobby, use any external cron service instead
  (e.g. cron-job.org): create an hourly job calling
  `https://YOUR-DOMAIN/api/cron/deals` with header
  `Authorization: Bearer YOUR_CRON_SECRET`. Same endpoint, same secret.
- Check it works: Vercel → your project → **Settings → Cron Jobs** shows the
  schedule and recent runs; a healthy run returns JSON with `ok: true`.

## Step 12: Create your admin account

1. On your live site, click **Sign up** and register with your own email and a
   strong password (confirm the email if asked).
2. In Supabase → **SQL Editor** → **New query**, paste this with your email and Run:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

3. Sign out and back in on the website. You now have the **Admin** panel
   (`/admin`): approve listings, verify sellers/KYC, run escrow deals, review
   withdrawals and edit fees/settings.
4. To remove admin access later, set the role back to `'buyer'` or `'seller'`
   the same way. Keep the number of admins small — admins can move escrow deals
   and read deal chats.

## Step 13: Connect your own domain (optional)

1. In Vercel, open your project → **Settings → Domains**.
2. Type your domain (e.g. `chaneelswap.com`) and click **Add**.
3. Vercel shows the DNS records to add. At your registrar, open DNS settings and
   add exactly the records Vercel shows (usually an `A` record and a `CNAME`
   for `www`).
4. Wait for DNS to update (minutes to a few hours). Vercel issues a free HTTPS
   certificate automatically.
5. After the domain works, update every place that still says the old address:
   `NEXT_PUBLIC_SITE_URL` in Vercel (+ redeploy), Supabase **Site URL** and
   **Redirect URLs** (Step 4), the Stripe webhook URL and NOWPayments IPN URL
   (Step 9), and any external cron job (Step 11).

## Step 14: Removing demo/testing data before launch

- **Production database starts empty.** The demo logins
  (`admin@chaneelswap.demo` etc.) and the ChampST testing listing exist only in
  the browser demo seed (`lib/seed.ts`) — they are never written to Supabase.
  Once the Supabase keys are set, real visitors see real (empty) data.
- **Before final handover**, remove the testing seed from the code so even demo
  mode is clean: in `lib/seed.ts` delete the `TESTING_LISTINGS` block (the
  ChampST listing), set `listings: []` again, delete the `public/testing/`
  folder, and bump `STATE_VERSION` in `lib/store.tsx` so browsers that saved
  demo state reseed cleanly. Change or remove the demo account passwords in
  `lib/seed.ts` at the same time.
- If any test rows were created in the real database while testing (test users,
  listings, deals), delete them in Supabase **Table Editor** before announcing —
  or simplest: test in a separate Supabase project and create a fresh one for
  production, running `schema.sql` there.

## Updating the site later

Whenever the code changes: upload/push the new code to GitHub, and Vercel
rebuilds and deploys automatically. Fee changes, announcements and the support
email do **not** need a redeploy — do those live in **Admin → Settings**.
Environment-variable changes always need a redeploy to take effect.

## Changing the logo and branding

- **Logo files** live in the `public` folder: `logo-light.png` (light
  backgrounds), `logo-dark.png` (dark backgrounds) and `icon.png` (browser tab
  icon). Replace them **keeping the same file names**, then redeploy.
- **Site name, tagline, support email, colors, fee tiers, categories:** edit
  `lib/config.ts`, then redeploy. (Fee tiers, the announcement banner and the
  support email can also be changed live in Admin → Settings.)
- **Colors:** the brand blue values appear in `lib/config.ts` and
  `tailwind.config.ts` — change them in both places.

---

## Testing checklist (use test keys before real money)

Do this on the deployed site (or a Vercel preview) before announcing:

- [ ] **Accounts:** sign up with email, confirm the email link returns you to the
      site logged in; sign in with Google; password reset email arrives.
- [ ] **Admin:** promote your account (Step 12), Admin panel opens.
- [ ] **KYC + listing:** sign up as seller, submit KYC, approve it in Admin,
      create a listing (analytics screenshot uploads), approve it in Admin —
      it appears on the marketplace.
- [ ] **Stripe test top-up:** with `pk_test_…`/`sk_test_…` keys and a test-mode
      webhook, top up using card `4242 4242 4242 4242`, any future expiry/CVC.
      Balance increases after checkout; Stripe → Developers → Webhooks shows a
      `200` delivery. (Switch to live keys + a live webhook afterwards.)
- [ ] **NOWPayments top-up:** top up a very small real amount; balance credits
      after the crypto payment confirms; IPN deliveries show success.
- [ ] **Full deal:** buyer buys the test listing (price + fee held), seller
      accepts and marks invite sent, buyer confirms completion — seller sees a
      pending payout dated +7 days. Emails arrive at each step.
- [ ] **Timers:** check Vercel Cron logs (or call `/api/cron/deals` with the
      secret header) — response is `ok: true`. A deal whose seller never
      invites is auto-cancelled + refunded after 24h.
- [ ] **Dispute:** open a dispute on a test deal — it freezes; resolve it from
      Admin (resume / refund buyer / force complete / partial release).
- [ ] **Withdrawal:** seller requests a withdrawal (KYC approved), Admin
      approves, marks paid — balance and emails update at each step. Reject one
      and confirm the amount returns to the balance.
- [ ] **Chat:** buyer and seller message in the deal chat; new messages appear
      live without refreshing (realtime, Step 3).
- [ ] **Email:** welcome + deal emails arrive from your domain, not in spam.
- [ ] **Cleanup:** remove test users/listings/deals and the ChampST seed
      (Step 14), switch Stripe to live keys, confirm `NEXT_PUBLIC_SITE_URL`
      and all webhook/IPN/cron URLs use the final domain.

---

## Option B — Any VPS (Node.js server)

Use this if you already have a VPS (e.g. Hetzner, DigitalOcean, Contabo).
Steps 1–6 and 9–10 (Supabase, payments, email) are identical.

### Requirements

- A VPS with **Node.js 20 or newer** and npm installed
- The project files copied to the server (via Git or SCP/SFTP)

### Steps

```bash
# 1. Get the code onto the server and enter the folder
cd chaneelswap-app

# 2. Create the environment file and fill in your values (Step 8)
cp .env.example .env.local

# 3. Install dependencies and build
npm install
npm run build

# 4. Start the production server (listens on port 3000)
npm start
```

Keep it running after logout with a process manager such as
[PM2](https://pm2.keymetrics.io): `npm install -g pm2`,
`pm2 start npm --name chaneelswap -- start`, `pm2 save`.

For the hourly timers on a VPS, add a system cron entry instead of Vercel Cron:

```bash
# crontab -e  →  run deal timers every hour
0 * * * * curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://YOUR-DOMAIN/api/cron/deals
```

### Reverse proxy + HTTPS

Visitors should reach the app on the normal web ports (80/443), not port 3000.
Use **Nginx** proxying your domain to `http://127.0.0.1:3000` plus Certbot for a
free HTTPS certificate, or **Caddy**
(`your-domain.com { reverse_proxy localhost:3000 }`, HTTPS automatic).
Point your domain's DNS `A` record at the VPS IP and open ports 80/443.

### Updating on a VPS

```bash
git pull          # or copy the new files over
npm install
npm run build
pm2 restart chaneelswap
```

---

## Quick troubleshooting

| Problem | Fix |
|---|---|
| Site loads in local mode (no real database) | Supabase env vars are missing. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Vercel → Settings → Environment Variables, or `.env.local` on a VPS) and redeploy/restart. |
| Sign-up works but no profile / admin SQL updates 0 rows | The schema was not run, or was run in a different Supabase project. Re-run `supabase/schema.sql` in the SQL Editor of the project whose keys you deployed. |
| Email confirmation / Google login does not return to the site | Supabase → Authentication → URL Configuration: Site URL and Redirect URLs must contain your exact live address (Step 4). |
| "Admin access only" after promoting | Sign out and back in so the site reloads your role. Double-check the email in the SQL matches the account exactly. |
| Top-up paid but balance did not increase | Check the webhook: Stripe → Developers → Webhooks (or NOWPayments IPN history) must show a successful delivery to your `/api/payments/…/webhook` URL, and `STRIPE_WEBHOOK_SECRET` / `NOWPAYMENTS_IPN_SECRET` + `SUPABASE_SERVICE_ROLE_KEY` must be set, then redeploy. |
| API routes answer `503 not_configured` | That feature's keys are missing (see Step 8). This is by design in demo mode — add the keys and redeploy. |
| No deal/payout emails | `RESEND_API_KEY` + `EMAIL_FROM` must both be set and the Resend domain verified (Step 10). Until then emails only appear in the server log. Check spam once. |
| Chat messages only appear after refresh | Realtime is not enabled on `messages` — do Step 3. |
| Screenshot/avatar upload fails | Check the buckets exist (Step 5) and you are signed in; images max 5 MB (screenshots) / 2 MB (avatars), JPG/PNG/WebP/GIF only. |
| Deals never auto-complete / payouts never release | The hourly cron is not running or `CRON_SECRET` is missing/mismatched (Step 11). On Vercel Hobby use an external cron service. |
| Build fails on Vercel | Confirm `package.json` is at the repository root and the Framework Preset is **Next.js**. Check the build log for the first error line. |
| Domain shows "Invalid Configuration" | The DNS records do not match what Vercel asked for yet, or DNS is still propagating. Re-check the records at your registrar and wait. |
| Listings page is empty on a fresh install | Expected — a new database starts empty. Sign up as a seller, complete KYC, approve it in Admin, then create and approve a listing. |

---

## Going-live checklist

- [ ] Supabase project created, `supabase/schema.sql` run, realtime enabled (Steps 1–3)
- [ ] Auth email + Google configured, Site URL / Redirect URLs set (Step 4)
- [ ] Storage buckets verified, `kyc-docs` private (Step 5)
- [ ] All environment variables set on the host; site no longer in demo mode (Step 8)
- [ ] Stripe live keys + webhook **or** NOWPayments live + IPN working (Step 9)
- [ ] Resend domain verified (SPF/DKIM), test emails not in spam (Step 10)
- [ ] Hourly cron running with `CRON_SECRET` (Step 11)
- [ ] Admin account created and promoted; support email updated (Admin → Settings)
- [ ] Fee tiers reviewed (Admin → Settings) — defaults: 7% / 5% / 4% / 3.5%, $10 minimum, buyer pays
- [ ] Custom domain connected with HTTPS; all URLs updated to the final domain
- [ ] Full testing checklist passed with test keys, then switched to live keys
- [ ] Demo/testing data removed (ChampST seed, demo passwords, test rows)
- [ ] Supabase database password and all secret keys stored somewhere safe
