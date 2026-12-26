# ChaneelSwap

**Buy and sell YouTube channels with escrow-protected payments.**

ChaneelSwap is a complete marketplace for buying and selling YouTube channels. Sellers list
channels for free after identity verification (KYC), buyers browse verified listings, and every
deal runs through a supervised escrow process: the buyer pays ChaneelSwap first, an escrow agent
supervises the Brand Account ownership transfer, the buyer reviews the channel from inside, and
only after the buyer confirms full ownership is the money released to the seller.

## Highlights

- **Marketplace** — browse and filter channels by niche (35), language, country, subscribers, revenue, watch time, RPM and more, with advanced filters and saved searches
- **Light / Dark / System theme** — switch from the Menu drawer; your choice is remembered
- **Escrow deals** — four deal types (Standard, Instant Buy, Fee Only, Service) with step-by-step deal rooms and supervised chat
- **Services marketplace** — video editing, thumbnails, SEO and more, ordered through the same escrow system
- **Seller KYC + due diligence** — identity verification before listing, plus optional $100 due-diligence reports (free for monetized listings $500+)
- **Promotions** — sellers can buy Recommended, MAX FIRE pin, Good Price, Performance Score Review and Auto-Update boosts
- **Tools** — Channel Price Calculator and YouTube Money Calculator
- **Admin panel** — approve listings & services, decide KYC, run escrow, moderate reviews, manage promotions and due-diligence requests, edit fees
- **Fees** — Standard 7% / Verified 5% / Premium 4%, $10 minimum; sellers pay by default, buyers pay on Instant Buy, 50/50 split optional; listing is free
- **Runs instantly in demo mode** — no database or API keys needed to preview the whole product

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) + React 18 + TypeScript |
| Styling | Tailwind CSS |
| Production database & auth | Supabase (Postgres + Auth + Row Level Security) |
| Demo mode | Built-in local data store persisted in the browser |
| Hosting | Vercel (recommended) or any Node.js VPS — see `DEPLOYMENT.md` |

## Quick start

You need [Node.js 20 or newer](https://nodejs.org). Then, from this folder:

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser. That's it — the app starts in **demo mode** with
sample users, listings and deals, so you can click through every flow immediately.

Other commands:

```bash
npm run build   # production build
npm start       # run the production build
```

## Clean handover state

ChaneelSwap ships **empty, like a fresh marketplace launch**: no sample channel listings, no
sample services, no sample reviews and no sample blog articles. Every listing area shows a clean
empty state until real content is added. The client team adds their own channels in two ways:

1. **Admin → Add Channel** — the admin adds a channel listing directly (full form: channel stats,
   metrics, price, artwork URL, Instant/Verified/Recommended/Pin/Good-Price toggles) and assigns
   it to a seller account or to the built-in **ChaneelSwap Official** seller profile. Admin-added
   listings go live immediately. Admin can also edit or delete any listing from the Listings tab.
2. **Seller self-service** — sellers sign up, complete KYC, and list their own channels from
   **Sell**; listings go live after admin approval.

Blog articles are managed in **Admin → Blog** (write, publish/unpublish, delete). The public blog
shows a clean empty state until the first article is published.

## Demo mode & demo logins

When Supabase environment variables are absent, ChaneelSwap runs entirely on a local demo store
(`lib/store.tsx` + `lib/seed.ts`). Data is saved in your browser's local storage, so your changes
survive page reloads but are visible only on your own machine. Use **Admin → Settings → Reset
demo data** to restore the clean seed at any time.

| Role | Email | Password | What to try |
|---|---|---|---|
| Admin | `admin@chaneelswap.demo` | `admin123` | Open `/admin`: **Add Channel**, approve listings, decide KYC, move deals through escrow, edit fees, write blog posts |
| Seller | `seller@chaneelswap.demo` | `seller123` | Create a listing, accept a deal, chat with the buyer |
| Buyer | `buyer@chaneelswap.demo` | `buyer123` | Buy a channel, follow the escrow timeline, confirm ownership |

A good end-to-end test: sign in as admin and add a channel (**Admin → Add Channel**) → sign in as
the buyer and buy it → sign in as the seller and accept → sign in as admin and advance the deal
step by step (confirm payment → agent invited → buyer review → 7-day wait → release escrow) →
watch the listing become "sold".

> ⚠️ **Before launch:** change these demo passwords (or switch to Supabase Auth — see
> DEPLOYMENT.md). Demo passwords exist only in the demo store; in production, accounts use
> Supabase Auth and no passwords are stored in the app or database.

## Changing brand, colors and fees

Everything brand-related lives in **`lib/config.ts`**:

- `siteConfig.name` — the site name shown in the header, footer, titles and legal pages
- `siteConfig.tagline`, `siteConfig.supportEmail`
- `siteConfig.colors` — primary blue, violet and navy (the Tailwind theme in `tailwind.config.ts`
  mirrors these values; change both together)
- `siteConfig.logoLight` / `logoDark` / `icon` — logo files in the `/public` folder
- `siteConfig.transferWaitDays` (7) and `siteConfig.payoutDelayDays` (7)
- `defaultFeeTiers` and `minFeeUsd` — the starting escrow fee tiers

**Fees can also be changed live without code:** sign in as admin → **Settings** → edit the fee
tier rows, announcement banner and support email → **Save settings**. New tiers apply to new
deals immediately (existing deals keep the fee they were created with). The Settings tab includes
a live fee preview calculator.

Categories and filter lists (niches, languages, countries) are also in `lib/config.ts`.

## Project structure

```
chaneelswap-app/
├── app/                    Pages (Next.js App Router)
│   ├── page.tsx            Home page
│   ├── listings/           Marketplace browse + filters
│   ├── channel/[id]/       Channel detail + Buy
│   ├── deals/[id]/         Escrow deal room (timeline + chat)
│   ├── sell/               Create a listing
│   ├── my-listings/        Seller's own listings
│   ├── my-deals/           Buyer's and seller's deals
│   ├── kyc/                Identity verification form
│   ├── admin/              Admin panel (listings, KYC, deals, users, chats, settings)
│   ├── fees/               Escrow fees + calculator
│   ├── how-to-buy/         Buyer guide
│   ├── faq/                Frequently asked questions
│   ├── terms/  privacy/  refund/   Legal pages
│   ├── login/  signup/     Auth pages
│   ├── layout.tsx          Root layout (header, footer, store provider)
│   └── globals.css         Tailwind + shared classes (btn-primary, card, badge, …)
├── components/             Header, Footer, ChannelCard, FiltersBar
├── lib/
│   ├── config.ts           Brand, colors, fees, categories, formatters  ← edit me
│   ├── types.ts            Shared TypeScript types
│   ├── seed.ts             Demo data (users, listings, deals)
│   ├── store.tsx           App store: hydrates + writes through to Supabase when configured; localStorage demo store otherwise
│   └── supabase.ts         Supabase client helper
├── supabase/
│   └── schema.sql          Production Postgres schema + RLS policies
├── public/                 Logo and icon files
├── .env.example            Environment variable template
├── DEPLOYMENT.md           Step-by-step hosting guide
└── README.md               This file
```

## Production setup (Supabase)

Demo mode is for previewing. For a real launch with real accounts:

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase **SQL Editor**, paste and run `supabase/schema.sql`. It creates the tables
   (`profiles`, `kyc_submissions`, `listings`, `deals`, `deal_messages`, `notifications`,
   `site_settings`), status constraints matching `lib/types.ts`, Row Level Security policies
   (public read of live listings, owners manage their own rows, admins full access), and a
   trigger that creates a profile row when a user signs up.
3. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Supabase → Project Settings → API.
4. Create the first admin: sign up on the site, then in the SQL Editor run
   `update public.profiles set role = 'admin' where email = 'you@example.com';`
5. Deploy the app (see `DEPLOYMENT.md`) and set the same two environment variables on the host.

The full non-expert walkthrough is in **`DEPLOYMENT.md`**.

## How deals work (Phase 1 — manual escrow)

1. Buyer clicks **Buy** → deal waits for the seller.
2. Seller accepts → buyer pays price + fee into escrow (admin confirms receipt).
3. Seller invites the escrow agent as a Brand Account owner.
4. Buyer gets manager access and reviews the channel from inside.
5. Ownership transfers; the 7-day primary-owner waiting period runs.
6. Buyer confirms full ownership → escrow releases; seller is paid 7 days after completion.
7. At any point before completion, the admin can cancel or refund the deal (fee included).

## Phase 2 roadmap

Phase 1 intentionally uses manual escrow steps (the admin confirms payments and advances deals).
Planned Phase 2 upgrades:

- **Payment gateway integration** — buyers pay online (card/bank) instead of manual confirmation
- **Automatic escrow** — payment webhooks move deals forward; payouts release on schedule
- **Real file uploads** — analytics screenshots and KYC document images stored in Supabase Storage
- **Email notifications** — deal updates, KYC decisions and payout alerts by email
- **Realtime chat** — instant deal-chat messages via Supabase Realtime

## License / ownership

This codebase was built as a client project. Brand assets (name, logo) belong to the project
owner; replace the files in `/public` and the values in `lib/config.ts` to rebrand.

## What's new in this version

- **Clean handover build:** all sample listings, services, reviews and blog articles removed; the
  marketplace ships empty with graceful empty states everywhere, ready for the client's own content
- **Admin → Add Channel:** add channel listings directly from the admin panel (assign to any
  seller or the ChaneelSwap Official profile), plus edit/delete for any listing
- **Admin → Blog:** write, publish and delete blog articles from the admin panel
- Full **Light / Dark / System** theme (Menu drawer → Theme), applied site-wide and saved in the browser
- Reference-style marketplace: left menu drawer, listing cards with Recommended/Instant badges, tag pills, SUBS/LANG/$-per-month stats and heart favourites
- New pages: Buy-by-category landing pages, seller profiles, Services marketplace, Escrow explainer, Due Diligence, Reviews, Top Sellers, Tools (two calculators), MCN, Ambassador Program, Blog, About
- Fees reworked: Standard 7% / Verified 5% / Premium 4% ($10 minimum), seller-pays by default, buyer pays on Instant Buy, optional 50/50 split — editable in Admin → Settings
- Seller promotions with demo balance (top up in your profile), favourites and saved searches
- The header language menu lists 12 languages; the interface itself stays in English in this version

## Changing the brand

Edit `lib/config.ts` for the site name, tagline, support email, company address and fee defaults.
Colors live in `app/globals.css` (CSS variables for light and dark). Logo files are in `public/`
(`logo-light.webp`, `logo-dark.webp`, `icon.webp`) — replace them to rebrand.
