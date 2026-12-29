-- ============================================================
-- ChaneelSwap — production database schema (Supabase / Postgres)
-- ------------------------------------------------------------
-- How to use:
--   1. Create a Supabase project (supabase.com).
--   2. Open SQL Editor, paste this whole file, and run it.
--   3. Copy the Project URL + anon key into .env.local
--      (see .env.example) and restart the app.
--
-- The table/column names mirror lib/types.ts so the demo store
-- in lib/store.tsx can be swapped for Supabase queries 1:1.
-- Statuses are enforced with CHECK constraints matching the
-- TypeScript unions (Role, ListingStatus, DealStatus, KYC).
-- Row Level Security is enabled on every table:
--   * anyone can read LIVE listings and site settings
--   * users manage their own rows (profile, listings, deals,
--     messages, notifications)
--   * admins (profiles.role = 'admin') can do everything
-- ============================================================

-- Extensions -------------------------------------------------
create extension if not exists "pgcrypto";
set check_function_bodies = off;


-- Helper: is the current user an admin? ----------------------
-- SECURITY DEFINER so RLS policies can call it safely.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Helper: keep updated_at fresh ------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- profiles — one row per Supabase Auth user
-- ============================================================
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null,
  email       text not null unique,
  role        text not null default 'buyer'
              check (role in ('buyer', 'seller', 'admin')),
  country     text not null default '',
  kyc_status  text not null default 'not_submitted'
              check (kyc_status in ('not_submitted', 'pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Marketplace users. Mirrors lib/types.ts User (passwords live in Supabase Auth, never here).';

-- ============================================================
-- kyc_submissions — identity verification requests
-- ============================================================
create table if not exists public.kyc_submissions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  full_name    text not null,
  id_type      text not null,            -- e.g. 'CNIC', 'Passport'
  id_number    text not null,
  country      text not null default '',
  note         text,
  status       text not null default 'pending'
               check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists kyc_submissions_user_idx on public.kyc_submissions (user_id);
create index if not exists kyc_submissions_status_idx on public.kyc_submissions (status);

comment on table public.kyc_submissions is 'Seller identity checks. Admins approve/reject; profiles.kyc_status mirrors the latest decision.';

-- ============================================================
-- listings — channels for sale
-- ============================================================
create table if not exists public.listings (
  id               uuid primary key default gen_random_uuid(),
  seller_id        uuid not null references public.profiles (id) on delete cascade,
  channel_name     text not null,
  niche            text not null,
  language         text not null default 'English',
  country          text not null default '',
  subscribers      integer not null default 0 check (subscribers >= 0),
  monthly_revenue  numeric(12, 2) not null default 0 check (monthly_revenue >= 0),
  monthly_views    integer not null default 0 check (monthly_views >= 0),
  monetized        boolean not null default false,
  price            numeric(12, 2) not null check (price > 0),
  description      text not null default '',
  analytics_note   text not null default '',
  featured         boolean not null default false,
  status           text not null default 'pending'
                   check (status in ('pending', 'live', 'rejected', 'sold', 'paused')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists listings_status_idx on public.listings (status);
create index if not exists listings_seller_idx on public.listings (seller_id);
create index if not exists listings_featured_idx on public.listings (featured) where featured = true;

comment on table public.listings is 'YouTube channels offered for sale. New listings start as pending and go live after admin review.';

-- ============================================================
-- deals — escrow transactions between a buyer and a seller
-- ============================================================
create table if not exists public.deals (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings (id) on delete restrict,
  buyer_id      uuid not null references public.profiles (id) on delete restrict,
  seller_id     uuid not null references public.profiles (id) on delete restrict,
  price         numeric(12, 2) not null check (price > 0),
  fee           numeric(12, 2) not null check (fee >= 0),
  status        text not null default 'pending_seller'
                check (status in (
                  'pending_seller',    -- buyer clicked Buy, waiting for seller
                  'awaiting_payment',  -- seller accepted, buyer must pay into escrow
                  'payment_held',      -- admin confirmed payment received
                  'transfer_invite',   -- seller invited escrow agent as owner
                  'buyer_review',      -- buyer has manager access, reviewing
                  'transfer_waiting',  -- 7-day ownership waiting period
                  'buyer_confirmed',   -- buyer confirmed full ownership
                  'completed',         -- escrow released to seller
                  'cancelled',
                  'refunded'
                )),
  history       jsonb not null default '[]'::jsonb,  -- [{status, at, by}, ...]
  created_at    timestamptz not null default now(),
  completed_at  timestamptz,
  payout_at     timestamptz,                          -- seller payout scheduled date
  updated_at    timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

create index if not exists deals_buyer_idx on public.deals (buyer_id);
create index if not exists deals_seller_idx on public.deals (seller_id);
create index if not exists deals_status_idx on public.deals (status);
create index if not exists deals_listing_idx on public.deals (listing_id);

comment on table public.deals is 'Escrow deals. Phase 1: admins advance each status manually; Phase 2 can automate payment + release.';

-- ============================================================
-- deal_messages — supervised chat inside each deal
-- ============================================================
create table if not exists public.deal_messages (
  id         uuid primary key default gen_random_uuid(),
  deal_id    uuid not null references public.deals (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  text       text not null check (char_length(trim(text)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists deal_messages_deal_idx on public.deal_messages (deal_id, created_at);

comment on table public.deal_messages is 'Buyer/seller chat per deal. Admins can read all chats for supervision and disputes.';

-- ============================================================
-- notifications — in-app alerts for users
-- ============================================================
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  title      text not null,
  body       text not null default '',
  link       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, read, created_at desc);

comment on table public.notifications is 'Per-user notifications (deal updates, KYC decisions, listing approvals).';

-- ============================================================
-- site_settings — single-row config edited in the admin panel
-- ============================================================
create table if not exists public.site_settings (
  id            integer primary key check (id = 1),  -- exactly one row
  fee_tiers     jsonb not null default '[
                  {"over": 20000, "percent": 3.5},
                  {"over": 10000, "percent": 4},
                  {"over": 1000,  "percent": 5},
                  {"over": 0,     "percent": 7}
                ]'::jsonb,
  announcement  text not null default '',
  support_email text not null default 'support@chaneelswap.example',
  updated_at    timestamptz not null default now()
);

insert into public.site_settings (id) values (1)
on conflict (id) do nothing;

comment on table public.site_settings is 'Fee tiers, announcement banner and support email. Edited from /admin Settings.';

-- ============================================================
-- updated_at triggers
-- ============================================================
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists kyc_submissions_set_updated_at on public.kyc_submissions;
create trigger kyc_submissions_set_updated_at
  before update on public.kyc_submissions
  for each row execute function public.set_updated_at();

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

drop trigger if exists deals_set_updated_at on public.deals;
create trigger deals_set_updated_at
  before update on public.deals
  for each row execute function public.set_updated_at();

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ============================================================
-- Auto-create a profile when a user signs up (Supabase Auth)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role, country)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'role', 'buyer'),
    coalesce(new.raw_user_meta_data ->> 'country', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles        enable row level security;
alter table public.kyc_submissions enable row level security;
alter table public.listings        enable row level security;
alter table public.deals           enable row level security;
alter table public.deal_messages   enable row level security;
alter table public.notifications   enable row level security;
alter table public.site_settings   enable row level security;

-- profiles ---------------------------------------------------
-- Users can read their own profile; admins can read all.
-- Public seller names/countries are exposed via listings joins
-- in the app layer, so profiles stay private by default.
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (id = auth.uid());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (
    -- users cannot promote themselves to admin or self-approve KYC
    public.is_admin()
    or (role <> 'admin' and kyc_status = (select kyc_status from public.profiles where id = auth.uid()))
  );

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- kyc_submissions --------------------------------------------
drop policy if exists "kyc_select_own_or_admin" on public.kyc_submissions;
create policy "kyc_select_own_or_admin"
  on public.kyc_submissions for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "kyc_insert_own" on public.kyc_submissions;
create policy "kyc_insert_own"
  on public.kyc_submissions for insert
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "kyc_admin_all" on public.kyc_submissions;
create policy "kyc_admin_all"
  on public.kyc_submissions for all
  using (public.is_admin())
  with check (public.is_admin());

-- listings ---------------------------------------------------
-- Anyone (including signed-out visitors) can read LIVE listings.
drop policy if exists "listings_select_live_or_own_or_admin" on public.listings;
create policy "listings_select_live_or_own_or_admin"
  on public.listings for select
  using (status = 'live' or seller_id = auth.uid() or public.is_admin());

drop policy if exists "listings_insert_own" on public.listings;
create policy "listings_insert_own"
  on public.listings for insert
  with check (
    seller_id = auth.uid()
    and status = 'pending'  -- new listings always start in review; no KYC gate (KYC is for withdrawals)
  );

drop policy if exists "listings_update_own_or_admin" on public.listings;
create policy "listings_update_own_or_admin"
  on public.listings for update
  using (seller_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (seller_id = auth.uid() and status in ('pending', 'paused'))  -- only admins approve/reject/feature
  );

drop policy if exists "listings_delete_own_or_admin" on public.listings;
create policy "listings_delete_own_or_admin"
  on public.listings for delete
  using (seller_id = auth.uid() or public.is_admin());

-- deals ------------------------------------------------------
drop policy if exists "deals_select_party_or_admin" on public.deals;
create policy "deals_select_party_or_admin"
  on public.deals for select
  using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());

drop policy if exists "deals_insert_buyer" on public.deals;
create policy "deals_insert_buyer"
  on public.deals for insert
  with check (
    buyer_id = auth.uid()
    and status = 'pending_seller'
    and exists (
      select 1 from public.listings
      where id = listing_id and status = 'live' and seller_id = deals.seller_id
    )
  );

-- Parties may nudge a deal (seller accepts, buyer confirms);
-- admins advance escrow steps. Tighten further in Phase 2 by
-- moving status transitions into a server function.
drop policy if exists "deals_update_party_or_admin" on public.deals;
create policy "deals_update_party_or_admin"
  on public.deals for update
  using (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin())
  with check (buyer_id = auth.uid() or seller_id = auth.uid() or public.is_admin());

drop policy if exists "deals_admin_all" on public.deals;
create policy "deals_admin_all"
  on public.deals for all
  using (public.is_admin())
  with check (public.is_admin());

-- deal_messages ----------------------------------------------
drop policy if exists "messages_select_party_or_admin" on public.deal_messages;
create policy "messages_select_party_or_admin"
  on public.deal_messages for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.deals
      where id = deal_id and (buyer_id = auth.uid() or seller_id = auth.uid())
    )
  );

drop policy if exists "messages_insert_party" on public.deal_messages;
create policy "messages_insert_party"
  on public.deal_messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.deals
      where id = deal_id and (buyer_id = auth.uid() or seller_id = auth.uid())
    )
  );

-- notifications ----------------------------------------------
drop policy if exists "notifications_select_own_or_admin" on public.notifications;
create policy "notifications_select_own_or_admin"
  on public.notifications for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_admin_all" on public.notifications;
create policy "notifications_admin_all"
  on public.notifications for all
  using (public.is_admin())
  with check (public.is_admin());

-- site_settings ----------------------------------------------
drop policy if exists "settings_select_public" on public.site_settings;
create policy "settings_select_public"
  on public.site_settings for select
  using (true);

drop policy if exists "settings_admin_all" on public.site_settings;
create policy "settings_admin_all"
  on public.site_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================
-- First admin
-- ------------------------------------------------------------
-- 1. Sign up on the website with the owner's email.
-- 2. Run this (replace the email) in the SQL Editor:
--
--    update public.profiles set role = 'admin'
--    where email = 'owner@example.com';
--
-- From then on, that account sees the full /admin panel.
-- ============================================================

-- ============================================================
-- Fix round additions (2026-12-21): extended listings, services,
-- reviews, favourites, saved searches, promotions, due
-- diligence, balances and the new fee model.
-- Everything below is idempotent — safe to run on a database
-- created from the original schema above.
-- ============================================================

-- profiles: public reputation + balance ---------------------
alter table public.profiles add column if not exists username          text unique;
alter table public.profiles add column if not exists avatar_seed       text not null default '';
alter table public.profiles add column if not exists rating            numeric(3, 2) not null default 0 check (rating >= 0 and rating <= 5);
alter table public.profiles add column if not exists rating_score      integer not null default 0 check (rating_score >= 0 and rating_score <= 100);
alter table public.profiles add column if not exists review_count      integer not null default 0 check (review_count >= 0);
alter table public.profiles add column if not exists badges            text[] not null default '{}';
alter table public.profiles add column if not exists deals_closed      integer not null default 0 check (deals_closed >= 0);
alter table public.profiles add column if not exists channels_sold     integer not null default 0 check (channels_sold >= 0);
alter table public.profiles add column if not exists services_sold     integer not null default 0 check (services_sold >= 0);
alter table public.profiles add column if not exists member_since      timestamptz not null default now();
alter table public.profiles add column if not exists avg_response_hours numeric(8, 2) not null default 24 check (avg_response_hours >= 0);
alter table public.profiles add column if not exists on_time_delivery  integer not null default 100 check (on_time_delivery >= 0 and on_time_delivery <= 100);
alter table public.profiles add column if not exists last_active       timestamptz not null default now();
alter table public.profiles add column if not exists online            boolean not null default false;
alter table public.profiles add column if not exists balance           numeric(12, 2) not null default 0 check (balance >= 0);

comment on column public.profiles.balance is 'Marketplace balance (USD). Promotions/due-diligence debit it; completed deals credit the seller. Every change is logged in balance_transactions.';

-- listings: extended analytics, flags, promotions, artwork --
alter table public.listings add column if not exists total_views       bigint not null default 0 check (total_views >= 0);
alter table public.listings add column if not exists views_48h         bigint not null default 0 check (views_48h >= 0);
alter table public.listings add column if not exists views_28d         bigint not null default 0 check (views_28d >= 0);
alter table public.listings add column if not exists views_12m         bigint not null default 0 check (views_12m >= 0);
alter table public.listings add column if not exists watch_time_90d    bigint not null default 0 check (watch_time_90d >= 0); -- hours
alter table public.listings add column if not exists watch_time_12m    bigint not null default 0 check (watch_time_12m >= 0); -- hours
alter table public.listings add column if not exists rpm               numeric(10, 2) not null default 0 check (rpm >= 0);
alter table public.listings add column if not exists revenue_last_year numeric(12, 2) not null default 0 check (revenue_last_year >= 0);
alter table public.listings add column if not exists creation_date     date;
alter table public.listings add column if not exists creation_year     integer check (creation_year between 2005 and 2100);
alter table public.listings add column if not exists last_upload       date;
alter table public.listings add column if not exists content_type      text not null default 'Mixed' check (content_type in ('Shorts', 'Long', 'Mixed'));
alter table public.listings add column if not exists audience_age_from integer not null default 18 check (audience_age_from >= 0);
alter table public.listings add column if not exists audience_age_to   integer not null default 44 check (audience_age_to >= audience_age_from);
alter table public.listings add column if not exists advanced_features integer not null default 0 check (advanced_features between 0 and 3);
alter table public.listings add column if not exists strikes           integer not null default 0 check (strikes between 0 and 3);
alter table public.listings add column if not exists ownership_verified boolean not null default false;
alter table public.listings add column if not exists verified          boolean not null default false; -- due-diligence report completed
alter table public.listings add column if not exists instant           boolean not null default false; -- pre-verified instant transfer
alter table public.listings add column if not exists channel_url       text not null default '';
alter table public.listings add column if not exists recommended_until timestamptz;
alter table public.listings add column if not exists pinned_until      timestamptz;
alter table public.listings add column if not exists good_price_until  timestamptz;
alter table public.listings add column if not exists auto_update_until timestamptz;
alter table public.listings add column if not exists performance_score integer check (performance_score between 0 and 100);
alter table public.listings add column if not exists bumped_at         timestamptz not null default now();
alter table public.listings add column if not exists screenshot_seeds  text[] not null default '{}';
alter table public.listings add column if not exists artwork_seed      text not null default '';
alter table public.listings add column if not exists artwork_from      text not null default '#2952FF';
alter table public.listings add column if not exists artwork_to        text not null default '#135DFB';

create index if not exists listings_verified_idx on public.listings (verified) where verified = true;
create index if not exists listings_instant_idx on public.listings (instant) where instant = true;
create index if not exists listings_bumped_idx on public.listings (bumped_at desc);

comment on column public.listings.verified is 'True once a due-diligence report completes (or an admin toggles it). Verified listings pay the lower Verified fee tier.';

-- services — creator services marketplace -------------------
create table if not exists public.services (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  category      text not null,
  title         text not null,
  excerpt       text not null default '',
  description   text not null default '',
  price         numeric(12, 2) not null check (price > 0),
  seller_id     uuid not null references public.profiles (id) on delete cascade,
  rating        numeric(3, 2) not null default 0 check (rating >= 0 and rating <= 5),
  review_count  integer not null default 0 check (review_count >= 0),
  deals         integer not null default 0 check (deals >= 0),
  delivery_days integer not null default 3 check (delivery_days >= 1),
  artwork_seed  text not null default '',
  artwork_from  text not null default '#2952FF',
  artwork_to    text not null default '#135DFB',
  status        text not null default 'pending'
                check (status in ('pending', 'live', 'paused', 'rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists services_status_idx on public.services (status);
create index if not exists services_seller_idx on public.services (seller_id);
create index if not exists services_category_idx on public.services (category);

comment on table public.services is 'Creator services (editing, thumbnails, SEO, ...). Orders become deals with deal_type = ''service''.';

-- deals: deal types, fee model, service delivery ------------
alter table public.deals add column if not exists service_id      uuid references public.services (id) on delete restrict;
alter table public.deals add column if not exists deal_type       text not null default 'standard'
  check (deal_type in ('standard', 'instant', 'fee_only', 'service'));
alter table public.deals add column if not exists fee_tier        text not null default 'standard'
  check (fee_tier in ('standard', 'verified', 'premium'));
alter table public.deals add column if not exists fee_payer       text not null default 'seller'
  check (fee_payer in ('buyer', 'seller', 'split'));
alter table public.deals add column if not exists buyer_fee       numeric(12, 2) not null default 0 check (buyer_fee >= 0);
alter table public.deals add column if not exists seller_fee      numeric(12, 2) not null default 0 check (seller_fee >= 0);
alter table public.deals add column if not exists delivered_at    timestamptz;
alter table public.deals add column if not exists auto_complete_at timestamptz;

-- Service deals have no listing; channel deals have no service.
alter table public.deals alter column listing_id drop not null;
alter table public.deals drop constraint if exists deals_subject_check;
alter table public.deals add constraint deals_subject_check
  check ((deal_type = 'service' and service_id is not null) or (deal_type <> 'service' and listing_id is not null));

-- Widen the status check for service steps.
alter table public.deals drop constraint if exists deals_status_check;
alter table public.deals add constraint deals_status_check
  check (status in (
    'pending_seller', 'awaiting_payment', 'payment_held',
    'transfer_invite', 'buyer_review', 'transfer_waiting', 'buyer_confirmed',
    'service_in_progress', 'service_delivered',
    'completed', 'cancelled', 'refunded'
  ));

create index if not exists deals_type_idx on public.deals (deal_type);
create index if not exists deals_service_idx on public.deals (service_id);

comment on column public.deals.fee is 'Total escrow fee (buyer_fee + seller_fee). Fee-only deals escrow just this amount; other deals escrow price + buyer_fee.';

-- reviews ----------------------------------------------------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('seller', 'service')),
  target_id   uuid not null, -- profiles.id for sellers, services.id for services
  author_id   uuid not null references public.profiles (id) on delete cascade,
  author_name text not null default '',
  rating      integer not null check (rating between 1 and 5),
  title       text not null default '',
  text        text not null default '',
  tags        text[] not null default '{}',
  status      text not null default 'published'
              check (status in ('published', 'pending', 'hidden')),
  sample      boolean not null default false, -- seeded demo reviews, labelled in the UI
  deal_id     uuid references public.deals (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists reviews_target_idx on public.reviews (target_type, target_id, status);
create index if not exists reviews_status_idx on public.reviews (status);

comment on table public.reviews is 'Buyer reviews of sellers and services. Admins publish/hide from the admin panel; rating aggregates on profiles/services follow published reviews.';

-- favourites -------------------------------------------------
create table if not exists public.favourites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'service')),
  target_id   uuid not null,
  created_at  timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create index if not exists favourites_user_idx on public.favourites (user_id);

-- saved_searches ---------------------------------------------
create table if not exists public.saved_searches (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  name       text not null default 'Saved search',
  filters    jsonb not null default '{}'::jsonb, -- mirrors SavedSearchFilters in lib/types.ts
  created_at timestamptz not null default now()
);

create index if not exists saved_searches_user_idx on public.saved_searches (user_id);

-- promotions -------------------------------------------------
create table if not exists public.promotions (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade, -- who paid (seller) or admin who granted
  type        text not null
              check (type in ('recommended', 'max_fire', 'good_price', 'performance_review', 'auto_update')),
  price       numeric(12, 2) not null default 0 check (price >= 0),
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz, -- null for one-time performance reviews
  granted_by  text not null default 'purchase' check (granted_by in ('purchase', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists promotions_listing_idx on public.promotions (listing_id, ends_at);
create index if not exists promotions_user_idx on public.promotions (user_id);

comment on table public.promotions is 'Seller-paid listing boosts. The live window is mirrored onto listings (recommended_until, pinned_until, good_price_until, auto_update_until, performance_score) for fast ordering.';

-- due_diligence_requests -------------------------------------
create table if not exists public.due_diligence_requests (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  price        numeric(12, 2) not null default 0 check (price >= 0),
  free         boolean not null default false, -- free for monetized listings priced $500+
  status       text not null default 'requested'
               check (status in ('requested', 'in_progress', 'completed', 'rejected')),
  risk_level   text check (risk_level in ('low', 'medium', 'high')),
  summary      text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  updated_at   timestamptz not null default now()
);

create index if not exists due_diligence_listing_idx on public.due_diligence_requests (listing_id, status);
create index if not exists due_diligence_requester_idx on public.due_diligence_requests (requester_id);

comment on table public.due_diligence_requests is 'Channel verification reports ($100, free for monetized $500+ listings). Completing one sets listings.verified = true; rejecting a paid request refunds the requester.';

-- balance_transactions — ledger for profiles.balance --------
create table if not exists public.balance_transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  amount        numeric(12, 2) not null, -- positive = credit, negative = debit
  kind          text not null
                check (kind in ('top_up', 'admin_grant', 'promotion', 'due_diligence', 'due_diligence_refund', 'deal_payout', 'deal_refund', 'withdrawal')),
  reference_id  uuid, -- promotion / due-diligence / deal id, when applicable
  note          text not null default '',
  created_at    timestamptz not null default now()
);

create index if not exists balance_transactions_user_idx on public.balance_transactions (user_id, created_at desc);

comment on table public.balance_transactions is 'Append-only ledger. profiles.balance is the running total; withdrawals require approved KYC.';

-- site_settings: new fee model -------------------------------
alter table public.site_settings add column if not exists fee_rates jsonb not null default
  '{"standard": 7, "verified": 5, "premium": 4}'::jsonb;
alter table public.site_settings add column if not exists min_fee numeric(12, 2) not null default 10 check (min_fee >= 0);
alter table public.site_settings add column if not exists fee_who_pays jsonb not null default
  '{"defaultPayer": "seller", "instantBuyerPays": true, "splitAllowed": true}'::jsonb;

comment on column public.site_settings.fee_rates is 'Percent per tier: Standard / Verified / Premium. fee_tiers stays for legacy readers and mirrors the Standard rate.';

-- updated_at triggers for the new tables ---------------------
drop trigger if exists services_set_updated_at on public.services;
create trigger services_set_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

drop trigger if exists reviews_set_updated_at on public.reviews;
create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

drop trigger if exists promotions_set_updated_at on public.promotions;
create trigger promotions_set_updated_at
  before update on public.promotions
  for each row execute function public.set_updated_at();

drop trigger if exists due_diligence_set_updated_at on public.due_diligence_requests;
create trigger due_diligence_set_updated_at
  before update on public.due_diligence_requests
  for each row execute function public.set_updated_at();

-- Row Level Security for the new tables ----------------------
alter table public.services               enable row level security;
alter table public.reviews                enable row level security;
alter table public.favourites             enable row level security;
alter table public.saved_searches         enable row level security;
alter table public.promotions             enable row level security;
alter table public.due_diligence_requests enable row level security;
alter table public.balance_transactions   enable row level security;

-- services: public reads LIVE services; sellers manage their own.
drop policy if exists "services_select_live_or_own_or_admin" on public.services;
create policy "services_select_live_or_own_or_admin"
  on public.services for select
  using (status = 'live' or seller_id = auth.uid() or public.is_admin());

drop policy if exists "services_insert_own" on public.services;
create policy "services_insert_own"
  on public.services for insert
  with check (seller_id = auth.uid() and status = 'pending');

drop policy if exists "services_update_own_or_admin" on public.services;
create policy "services_update_own_or_admin"
  on public.services for update
  using (seller_id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (seller_id = auth.uid() and status in ('pending', 'paused')));

drop policy if exists "services_admin_all" on public.services;
create policy "services_admin_all"
  on public.services for all
  using (public.is_admin())
  with check (public.is_admin());

-- reviews: published reviews are public; authors write their own; admins moderate.
drop policy if exists "reviews_select_published_or_own_or_admin" on public.reviews;
create policy "reviews_select_published_or_own_or_admin"
  on public.reviews for select
  using (status = 'published' or author_id = auth.uid() or public.is_admin());

drop policy if exists "reviews_insert_own" on public.reviews;
create policy "reviews_insert_own"
  on public.reviews for insert
  with check (author_id = auth.uid());

drop policy if exists "reviews_admin_all" on public.reviews;
create policy "reviews_admin_all"
  on public.reviews for all
  using (public.is_admin())
  with check (public.is_admin());

-- favourites & saved searches: strictly private.
drop policy if exists "favourites_own_or_admin" on public.favourites;
create policy "favourites_own_or_admin"
  on public.favourites for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "saved_searches_own_or_admin" on public.saved_searches;
create policy "saved_searches_own_or_admin"
  on public.saved_searches for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- promotions: sellers see/buy their own; admins grant and manage all.
drop policy if exists "promotions_select_own_or_admin" on public.promotions;
create policy "promotions_select_own_or_admin"
  on public.promotions for select
  using (
    public.is_admin()
    or user_id = auth.uid()
    or exists (select 1 from public.listings where id = listing_id and seller_id = auth.uid())
  );

drop policy if exists "promotions_insert_own" on public.promotions;
create policy "promotions_insert_own"
  on public.promotions for insert
  with check (
    granted_by = 'purchase'
    and user_id = auth.uid()
    and exists (select 1 from public.listings where id = listing_id and seller_id = auth.uid())
  );

drop policy if exists "promotions_admin_all" on public.promotions;
create policy "promotions_admin_all"
  on public.promotions for all
  using (public.is_admin())
  with check (public.is_admin());

-- due diligence: requester and listing seller can follow; admins decide.
drop policy if exists "due_diligence_select_party_or_admin" on public.due_diligence_requests;
create policy "due_diligence_select_party_or_admin"
  on public.due_diligence_requests for select
  using (
    public.is_admin()
    or requester_id = auth.uid()
    or exists (select 1 from public.listings where id = listing_id and seller_id = auth.uid())
  );

drop policy if exists "due_diligence_insert_own" on public.due_diligence_requests;
create policy "due_diligence_insert_own"
  on public.due_diligence_requests for insert
  with check (requester_id = auth.uid() and status = 'requested');

drop policy if exists "due_diligence_admin_all" on public.due_diligence_requests;
create policy "due_diligence_admin_all"
  on public.due_diligence_requests for all
  using (public.is_admin())
  with check (public.is_admin());

-- balance ledger: users read their own; writes happen server-side/admin.
drop policy if exists "balance_transactions_select_own_or_admin" on public.balance_transactions;
create policy "balance_transactions_select_own_or_admin"
  on public.balance_transactions for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "balance_transactions_admin_all" on public.balance_transactions;
create policy "balance_transactions_admin_all"
  on public.balance_transactions for all
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================
-- PHASE 2 STAGE A (2026-12-22): database + auth finalization
-- ------------------------------------------------------------
-- Adds the wallet/escrow money tables, chats, blog, payment
-- events and storage buckets the Phase 2 plan calls for, and
-- aligns the fee columns with the current buyer-pays amount
-- tiers (7% < $1k, 5% > $1k, 4% > $10k, 3.5% > $20k, min $10;
-- see lib/config.ts). Everything below is idempotent: safe to
-- run on a fresh project or one created from the sections
-- above, and safe to re-run.
--
-- Money rule (Phase 2): balances only ever move through
-- ledger_entries written by server code (service-role key).
-- wallets holds the cached totals; profiles.balance is a
-- legacy Phase 1 mirror and is no longer authoritative.
-- ============================================================

-- profiles / listings / notifications / kyc: missing columns --
alter table public.profiles add column if not exists description text not null default '';
alter table public.profiles add column if not exists avatar_url  text;
alter table public.listings add column if not exists artwork_url text;
alter table public.notifications add column if not exists type     text not null default 'info';
alter table public.notifications add column if not exists metadata jsonb not null default '{}'::jsonb;
-- KYC provider (Didit etc., Phase 2 stage 6): profiles.kyc_status
-- remains the single status the app reads; these track the vendor.
alter table public.kyc_submissions add column if not exists provider     text;
alter table public.kyc_submissions add column if not exists provider_ref text;
alter table public.kyc_submissions add column if not exists document_paths text[] not null default '{}';

comment on column public.profiles.kyc_status is 'KYC state read by the app: not_submitted / pending / approved / rejected. KYC gates withdrawals (and $500+ card top-ups), not listing.';
comment on column public.profiles.balance is 'LEGACY Phase 1 mirror. Phase 2 source of truth is public.wallets + public.ledger_entries.';

-- Safe public view of seller profiles (no email/balance/KYC).
-- Owned by postgres so it can read past profiles RLS; only the
-- listed columns are exposed.
create or replace view public.public_profiles as
  select id, name, username, role, country, avatar_seed, avatar_url,
         rating, rating_score, review_count, badges, deals_closed,
         channels_sold, services_sold, member_since, avg_response_hours,
         on_time_delivery, last_active, online, description, created_at
  from public.profiles;
grant select on public.public_profiles to anon, authenticated;

-- deals: buyer-pays fee model --------------------------------
alter table public.deals add column if not exists fee_rate numeric(5, 2) not null default 7
  check (fee_rate >= 0 and fee_rate <= 100);
update public.deals
   set fee_payer = 'buyer', buyer_fee = fee, seller_fee = 0
 where fee_payer <> 'buyer' or seller_fee <> 0;
alter table public.deals alter column fee_payer set default 'buyer';
alter table public.deals drop constraint if exists deals_fee_payer_check;
alter table public.deals add constraint deals_fee_payer_check check (fee_payer = 'buyer');
alter table public.deals drop column if exists fee_tier; -- old Standard/Verified/Premium model
comment on column public.deals.fee_rate is 'Amount-tier percent applied at deal creation (7 / 5 / 4 / 3.5). Buyer pays fee on top of price; seller receives full price.';
comment on column public.listings.verified is 'True once a due-diligence report completes (or an admin toggles it).';

-- site_settings: drop old seller-pays fee config -------------
alter table public.site_settings drop column if exists fee_rates;
alter table public.site_settings drop column if exists fee_who_pays;
comment on column public.site_settings.fee_tiers is 'Buyer-pays amount tiers [{over, percent}]: 7% under $1,000, 5% over $1,000, 4% over $10,000, 3.5% over $20,000.';

-- ============================================================
-- wallets — one USD wallet per user, cached totals
-- ============================================================
create table if not exists public.wallets (
  user_id                uuid primary key references public.profiles (id) on delete cascade,
  currency               text not null default 'USD' check (currency = 'USD'),
  available_balance      numeric(14, 2) not null default 0 check (available_balance >= 0),
  held_balance           numeric(14, 2) not null default 0 check (held_balance >= 0),           -- escrow holds
  pending_payout_balance numeric(14, 2) not null default 0 check (pending_payout_balance >= 0), -- 7-day payout hold
  lifetime_topups        numeric(14, 2) not null default 0 check (lifetime_topups >= 0),
  lifetime_withdrawals   numeric(14, 2) not null default 0 check (lifetime_withdrawals >= 0),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
comment on table public.wallets is 'Cached USD balances. Only server code (service role) writes here, always paired with ledger_entries in the same transaction.';

insert into public.wallets (user_id) select id from public.profiles
on conflict (user_id) do nothing;

create or replace function public.create_wallet_for_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists profiles_create_wallet on public.profiles;
create trigger profiles_create_wallet
  after insert on public.profiles
  for each row execute function public.create_wallet_for_profile();

-- ============================================================
-- ledger_entries — append-only double-entry style money log
-- Every balance change writes balanced debit/credit rows
-- (e.g. escrow hold: debit buyer available, credit escrow).
-- ============================================================
create table if not exists public.ledger_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references public.profiles (id) on delete restrict, -- null = platform/external leg
  deal_id         uuid references public.deals (id) on delete restrict,
  account         text not null check (account in
                    ('user_available', 'user_held', 'user_pending_payout',
                     'escrow', 'platform_fees', 'external')),
  entry_type      text not null check (entry_type in
                    ('topup', 'escrow_hold', 'escrow_release', 'fee',
                     'payout_hold', 'payout_release', 'refund', 'withdrawal',
                     'promotion', 'due_diligence', 'due_diligence_refund',
                     'admin_grant', 'adjustment')),
  direction       text not null check (direction in ('debit', 'credit')),
  amount          numeric(14, 2) not null check (amount > 0),
  currency        text not null default 'USD' check (currency = 'USD'),
  balance_after   numeric(14, 2), -- wallet bucket total after this entry, when user-scoped
  reference_type  text,           -- 'topup' | 'withdrawal' | 'promotion' | ...
  reference_id    uuid,
  idempotency_key text unique,    -- one logical money move = one key per leg
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);
create index if not exists ledger_user_idx on public.ledger_entries (user_id, created_at desc);
create index if not exists ledger_deal_idx on public.ledger_entries (deal_id, created_at);
create index if not exists ledger_reference_idx on public.ledger_entries (reference_type, reference_id);
comment on table public.ledger_entries is 'Append-only. Never update or delete; correct mistakes with an adjustment entry. Writes are server-side only (service role).';

-- ============================================================
-- topups — card (Stripe) / crypto (NOWPayments) balance top-ups
-- ============================================================
create table if not exists public.topups (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete restrict,
  provider       text not null check (provider in ('stripe', 'nowpayments', 'manual')),
  provider_ref   text, -- Stripe session/payment id or NOWPayments invoice/payment id
  amount         numeric(14, 2) not null check (amount > 0), -- USD credited on completion
  currency       text not null default 'USD',
  crypto_currency text,           -- e.g. 'usdttrc20' for crypto top-ups
  crypto_amount  numeric(20, 8),  -- amount actually received, in crypto_currency
  status         text not null default 'pending'
                 check (status in ('pending', 'processing', 'completed', 'failed', 'expired', 'refunded')),
  checkout_url   text,
  metadata       jsonb not null default '{}'::jsonb,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists topups_provider_ref_uidx
  on public.topups (provider, provider_ref) where provider_ref is not null;
create index if not exists topups_user_idx on public.topups (user_id, created_at desc);
create index if not exists topups_status_idx on public.topups (status, created_at);
comment on table public.topups is 'Balance top-ups. Created/completed by server code from provider webhooks; completion credits the wallet via ledger_entries.';

-- ============================================================
-- withdrawals — payout requests (KYC required, ~48h SLA)
-- ============================================================
create table if not exists public.withdrawals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete restrict,
  method         text not null check (method in ('card', 'crypto', 'bank', 'payoneer', 'manual')),
  amount         numeric(14, 2) not null check (amount > 0),
  fee            numeric(14, 2) not null default 0 check (fee >= 0), -- e.g. flat $1 crypto
  net_amount     numeric(14, 2) generated always as (amount - fee) stored,
  destination    text not null default '', -- wallet address / masked card / account label
  crypto_currency text,
  status         text not null default 'requested'
                 check (status in ('requested', 'approved', 'processing', 'completed', 'rejected', 'cancelled')),
  provider       text,
  provider_ref   text,
  reviewed_by    uuid references public.profiles (id),
  note           text not null default '',
  processed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (fee <= amount)
);
create index if not exists withdrawals_user_idx on public.withdrawals (user_id, created_at desc);
create index if not exists withdrawals_status_idx on public.withdrawals (status, created_at);
comment on table public.withdrawals is 'User withdrawal requests. Back to the original top-up method where possible; admins approve/process from the queue.';

-- ============================================================
-- chats / chat_participants / messages
-- Deal chats, the pinned support thread and direct chats.
-- (deal_messages above is the Phase 1 table; rows are copied
-- across below and new code uses messages.)
-- ============================================================
create table if not exists public.chats (
  id         uuid primary key default gen_random_uuid(),
  type       text not null default 'deal' check (type in ('deal', 'support', 'direct')),
  deal_id    uuid unique references public.deals (id) on delete cascade,
  subject    text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'deal' or deal_id is not null)
);
create index if not exists chats_type_idx on public.chats (type, updated_at desc);

create table if not exists public.chat_participants (
  chat_id      uuid not null references public.chats (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role         text not null default 'member' check (role in ('buyer', 'seller', 'agent', 'member')),
  last_read_at timestamptz,
  joined_at    timestamptz not null default now(),
  primary key (chat_id, user_id)
);
create index if not exists chat_participants_user_idx on public.chat_participants (user_id);

create table if not exists public.messages (
  id          uuid primary key default gen_random_uuid(),
  chat_id     uuid not null references public.chats (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(trim(body)) > 0),
  attachments jsonb not null default '[]'::jsonb, -- [{path, name, mime, size}] in storage
  created_at  timestamptz not null default now(),
  edited_at   timestamptz
);
create index if not exists messages_chat_idx on public.messages (chat_id, created_at);
comment on table public.messages is 'Chat messages. Realtime is enabled on this table (see publication below); admins/agents join chats for disputes.';

-- Backfill Phase 1 deal_messages into chats/messages (idempotent).
insert into public.chats (type, deal_id)
  select 'deal', d.id from public.deals d
  where exists (select 1 from public.deal_messages m where m.deal_id = d.id)
on conflict (deal_id) do nothing;
insert into public.chat_participants (chat_id, user_id, role)
  select c.id, d.buyer_id, 'buyer' from public.chats c join public.deals d on d.id = c.deal_id
on conflict do nothing;
insert into public.chat_participants (chat_id, user_id, role)
  select c.id, d.seller_id, 'seller' from public.chats c join public.deals d on d.id = c.deal_id
on conflict do nothing;
insert into public.messages (id, chat_id, sender_id, body, created_at)
  select m.id, c.id, m.sender_id, m.text, m.created_at
  from public.deal_messages m join public.chats c on c.deal_id = m.deal_id
on conflict (id) do nothing;

-- ============================================================
-- blog_posts — admin-managed articles (mirrors BlogPost)
-- ============================================================
create table if not exists public.blog_posts (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  title        text not null,
  category     text not null default '',
  topics       text[] not null default '{}',
  excerpt      text not null default '',
  author       text not null default '',
  date         date not null default current_date,
  read_minutes integer not null default 1 check (read_minutes >= 1),
  tldr         text not null default '',
  sections     jsonb not null default '[]'::jsonb, -- [{heading, paragraphs[]}]
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists blog_posts_published_idx on public.blog_posts (published, date desc);
comment on table public.blog_posts is 'Blog articles. Published posts are public; admins manage drafts from the admin panel.';

-- ============================================================
-- payment_events — raw provider webhooks (idempotency + audit)
-- ============================================================
create table if not exists public.payment_events (
  id           uuid primary key default gen_random_uuid(),
  provider     text not null check (provider in ('stripe', 'nowpayments', 'didit', 'manual')),
  event_id     text not null, -- provider's own event id
  event_type   text not null default '',
  payload      jsonb not null default '{}'::jsonb,
  status       text not null default 'received'
               check (status in ('received', 'processed', 'ignored', 'failed')),
  processed_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (provider, event_id)
);
create index if not exists payment_events_status_idx on public.payment_events (status, created_at);
comment on table public.payment_events is 'Every payment/KYC webhook, stored before processing. Unique (provider, event_id) makes retries safe. Server/admin only.';

-- ============================================================
-- admin_audit_log — who did what in the admin panel
-- ============================================================
create table if not exists public.admin_audit_log (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  target_type text not null default '',
  target_id   text not null default '',
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_log_actor_idx on public.admin_audit_log (actor_id, created_at desc);

-- updated_at triggers for Stage A tables ---------------------
drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at before update on public.wallets
  for each row execute function public.set_updated_at();
drop trigger if exists topups_set_updated_at on public.topups;
create trigger topups_set_updated_at before update on public.topups
  for each row execute function public.set_updated_at();
drop trigger if exists withdrawals_set_updated_at on public.withdrawals;
create trigger withdrawals_set_updated_at before update on public.withdrawals
  for each row execute function public.set_updated_at();
drop trigger if exists chats_set_updated_at on public.chats;
create trigger chats_set_updated_at before update on public.chats
  for each row execute function public.set_updated_at();
drop trigger if exists blog_posts_set_updated_at on public.blog_posts;
create trigger blog_posts_set_updated_at before update on public.blog_posts
  for each row execute function public.set_updated_at();

-- Signup bootstrap: profile + username + wallet ---------------
-- Replaces the Phase 1 handle_new_user. Role is clamped so a
-- crafted signup payload can never self-grant 'admin'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := coalesce(nullif(new.raw_user_meta_data ->> 'name', ''),
                          nullif(new.raw_user_meta_data ->> 'full_name', ''),
                          split_part(new.email, '@', 1));
  v_role text := case when new.raw_user_meta_data ->> 'role' = 'seller'
                      then 'seller' else 'buyer' end;
  v_base text := nullif(regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9]+', '', 'g'), '');
  v_username text;
  v_n integer := 2;
begin
  v_base := coalesce(v_base, 'user');
  v_username := v_base;
  while exists (select 1 from public.profiles where username = v_username) loop
    v_username := v_base || v_n::text;
    v_n := v_n + 1;
  end loop;
  insert into public.profiles (id, name, username, email, role, country, avatar_seed, avatar_url)
  values (
    new.id, v_name, v_username, new.email, v_role,
    coalesce(new.raw_user_meta_data ->> 'country', ''),
    new.id::text,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: chat membership (SECURITY DEFINER avoids RLS recursion)
create or replace function public.is_chat_participant(p_chat_id uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.chat_participants
    where chat_id = p_chat_id and user_id = auth.uid()
  );
$$;

-- ============================================================
-- Row Level Security — Stage A tables
-- Users read their own money rows; money writes are server
-- (service role) or admin only. Public reads: live listings,
-- live services, published reviews, published blog, settings.
-- ============================================================
alter table public.wallets         enable row level security;
alter table public.ledger_entries  enable row level security;
alter table public.topups          enable row level security;
alter table public.withdrawals     enable row level security;
alter table public.chats           enable row level security;
alter table public.chat_participants enable row level security;
alter table public.messages        enable row level security;
alter table public.blog_posts      enable row level security;
alter table public.payment_events  enable row level security;
alter table public.admin_audit_log enable row level security;

drop policy if exists "wallets_select_own_or_admin" on public.wallets;
create policy "wallets_select_own_or_admin" on public.wallets for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "wallets_admin_all" on public.wallets;
create policy "wallets_admin_all" on public.wallets for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ledger_select_own_or_admin" on public.ledger_entries;
create policy "ledger_select_own_or_admin" on public.ledger_entries for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ledger_admin_all" on public.ledger_entries;
create policy "ledger_admin_all" on public.ledger_entries for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "topups_select_own_or_admin" on public.topups;
create policy "topups_select_own_or_admin" on public.topups for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "topups_admin_all" on public.topups;
create policy "topups_admin_all" on public.topups for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "withdrawals_select_own_or_admin" on public.withdrawals;
create policy "withdrawals_select_own_or_admin" on public.withdrawals for select
  using (user_id = auth.uid() or public.is_admin());
-- Users may request a withdrawal only with approved KYC.
drop policy if exists "withdrawals_insert_own_kyc" on public.withdrawals;
create policy "withdrawals_insert_own_kyc" on public.withdrawals for insert
  with check (
    user_id = auth.uid() and status = 'requested'
    and exists (select 1 from public.profiles
                where id = auth.uid() and kyc_status = 'approved')
  );
drop policy if exists "withdrawals_admin_all" on public.withdrawals;
create policy "withdrawals_admin_all" on public.withdrawals for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "chats_select_participant_or_admin" on public.chats;
create policy "chats_select_participant_or_admin" on public.chats for select
  using (public.is_chat_participant(id) or public.is_admin());
drop policy if exists "chats_admin_all" on public.chats;
create policy "chats_admin_all" on public.chats for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "chat_participants_select_own_chat_or_admin" on public.chat_participants;
create policy "chat_participants_select_own_chat_or_admin" on public.chat_participants for select
  using (public.is_chat_participant(chat_id) or public.is_admin());
-- Participants may update their own row (last_read_at).
drop policy if exists "chat_participants_update_own" on public.chat_participants;
create policy "chat_participants_update_own" on public.chat_participants for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "chat_participants_admin_all" on public.chat_participants;
create policy "chat_participants_admin_all" on public.chat_participants for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "messages_select_participant_or_admin" on public.messages;
create policy "messages_select_participant_or_admin" on public.messages for select
  using (public.is_chat_participant(chat_id) or public.is_admin());
drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages for insert
  with check (sender_id = auth.uid() and public.is_chat_participant(chat_id));
drop policy if exists "messages_admin_all" on public.messages;
create policy "messages_admin_all" on public.messages for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "blog_select_published_or_admin" on public.blog_posts;
create policy "blog_select_published_or_admin" on public.blog_posts for select
  using (published = true or public.is_admin());
drop policy if exists "blog_admin_all" on public.blog_posts;
create policy "blog_admin_all" on public.blog_posts for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payment_events_admin_all" on public.payment_events;
create policy "payment_events_admin_all" on public.payment_events for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_audit_log_admin_all" on public.admin_audit_log;
create policy "admin_audit_log_admin_all" on public.admin_audit_log for all
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- Storage buckets
-- Path convention: <bucket>/<user_id>/<file> — the first
-- folder is the owner, which the policies below enforce.
--   avatars      public  (profile pictures)
--   channel-art  public  (listing artwork + screenshots)
--   kyc-docs     private (identity documents, owner+admin)
-- ============================================================
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('channel-art', 'channel-art', true),
  ('kyc-docs', 'kyc-docs', false)
on conflict (id) do update set public = excluded.public;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects for select
  using (bucket_id = 'avatars');
drop policy if exists "avatars_own_write" on storage.objects;
create policy "avatars_own_write" on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars_own_update" on storage.objects;
create policy "avatars_own_update" on storage.objects for update
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))
  with check (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "avatars_own_delete" on storage.objects;
create policy "avatars_own_delete" on storage.objects for delete
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "channel_art_public_read" on storage.objects;
create policy "channel_art_public_read" on storage.objects for select
  using (bucket_id = 'channel-art');
drop policy if exists "channel_art_own_write" on storage.objects;
create policy "channel_art_own_write" on storage.objects for insert
  with check (bucket_id = 'channel-art' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "channel_art_own_update" on storage.objects;
create policy "channel_art_own_update" on storage.objects for update
  using (bucket_id = 'channel-art' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))
  with check (bucket_id = 'channel-art' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "channel_art_own_delete" on storage.objects;
create policy "channel_art_own_delete" on storage.objects for delete
  using (bucket_id = 'channel-art' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "kyc_docs_own_or_admin_read" on storage.objects;
create policy "kyc_docs_own_or_admin_read" on storage.objects for select
  using (bucket_id = 'kyc-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "kyc_docs_own_write" on storage.objects;
create policy "kyc_docs_own_write" on storage.objects for insert
  with check (bucket_id = 'kyc-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "kyc_docs_admin_all" on storage.objects;
create policy "kyc_docs_admin_all" on storage.objects for all
  using (bucket_id = 'kyc-docs' and public.is_admin())
  with check (bucket_id = 'kyc-docs' and public.is_admin());

-- Realtime (Stage 9): enable replication for chat messages +
-- notifications in Dashboard -> Database -> Replication
-- (supabase_realtime publication), or run these two lines
-- separately in the SQL Editor (ALTER PUBLICATION cannot run
-- inside a transaction/DO block, and errors if already added):
--   alter publication supabase_realtime add table public.messages;
--   alter publication supabase_realtime add table public.notifications;

-- ============================================================
-- Phase 2 Stage B — escrow ledger + payments (idempotent)
-- Money moves run server-side only (service role) through
-- public.ledger_move(): one call = one Postgres transaction
-- applying balanced debit/credit legs to ledger_entries and
-- the cached wallet buckets together. Deterministic
-- idempotency keys make webhook/cron/route retries safe.
-- ============================================================

-- Deal escrow timers / dispute / payout state. Status values
-- stay the Stage A set (UI unchanged); dispute is a freeze
-- flag on top of the current status, not a status itself.
alter table public.deals add column if not exists invite_deadline_at  timestamptz; -- funded + 24h: seller must invite agent
alter table public.deals add column if not exists seller_accepted_at  timestamptz;
alter table public.deals add column if not exists invite_sent_at      timestamptz;
alter table public.deals add column if not exists inspection_ends_at  timestamptz; -- invite + 7 days
alter table public.deals add column if not exists dispute_status      text not null default 'none'
  check (dispute_status in ('none', 'open', 'resolved'));
alter table public.deals add column if not exists dispute_reason      text not null default '';
alter table public.deals add column if not exists disputed_by         uuid references public.profiles (id);
alter table public.deals add column if not exists disputed_at         timestamptz;
alter table public.deals add column if not exists dispute_resolved_at timestamptz;
alter table public.deals add column if not exists payout_released_at  timestamptz; -- seller pending -> available done
alter table public.deals add column if not exists refunded_at         timestamptz;
alter table public.deals add column if not exists cancelled_at        timestamptz;

create index if not exists deals_invite_deadline_idx
  on public.deals (invite_deadline_at) where status = 'payment_held';
create index if not exists deals_inspection_idx
  on public.deals (inspection_ends_at) where status in ('buyer_review', 'transfer_waiting');
create index if not exists deals_payout_idx
  on public.deals (payout_at) where status = 'completed' and payout_released_at is null;
create index if not exists deals_dispute_idx
  on public.deals (dispute_status) where dispute_status = 'open';

comment on column public.deals.dispute_status is 'open = frozen: cron timers and payout release skip the deal until an admin resolves it.';
comment on column public.withdrawals.status is 'requested = pending admin review (funds already debited), approved, processing, completed = paid out, rejected (funds refunded to balance), cancelled.';

-- ------------------------------------------------------------
-- ledger_move(p_legs jsonb) — atomic balanced money move.
-- Each leg: {user_id, deal_id, account, entry_type, direction,
--   amount, reference_type, reference_id, idempotency_key,
--   metadata, lifetime_topups_delta, lifetime_withdrawals_delta}
-- User accounts (user_available/user_held/user_pending_payout)
-- adjust that wallet bucket: credit adds, debit subtracts and
-- fails the whole move if the bucket would go negative.
-- escrow/platform_fees/external legs are ledger-only.
-- Returns {applied: bool, duplicate: bool}. If any leg's
-- idempotency_key already exists the move is a no-op duplicate
-- (keys are deterministic per logical operation, so a retry
-- always presents the same full set of legs).
-- ------------------------------------------------------------
create or replace function public.ledger_move(p_legs jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leg        jsonb;
  v_debits     numeric := 0;
  v_credits    numeric := 0;
  v_amount     numeric;
  v_user       uuid;
  v_account    text;
  v_direction  text;
  v_balance    numeric;
  v_bucket     text;
begin
  if p_legs is null or jsonb_typeof(p_legs) <> 'array' or jsonb_array_length(p_legs) = 0 then
    raise exception 'ledger_move: p_legs must be a non-empty array';
  end if;

  -- Validate + balance check before touching anything.
  for v_leg in select * from jsonb_array_elements(p_legs) loop
    v_amount := (v_leg ->> 'amount')::numeric;
    if v_amount is null or v_amount <= 0 then
      raise exception 'ledger_move: leg amount must be > 0';
    end if;
    if coalesce(v_leg ->> 'idempotency_key', '') = '' then
      raise exception 'ledger_move: every leg needs an idempotency_key';
    end if;
    if (v_leg ->> 'direction') = 'debit' then
      v_debits := v_debits + v_amount;
    elsif (v_leg ->> 'direction') = 'credit' then
      v_credits := v_credits + v_amount;
    else
      raise exception 'ledger_move: direction must be debit or credit';
    end if;
  end loop;
  if v_debits <> v_credits then
    raise exception 'ledger_move: unbalanced move (debits % <> credits %)', v_debits, v_credits;
  end if;

  -- Idempotency: a previous identical move already landed.
  if exists (
    select 1 from public.ledger_entries le
    where le.idempotency_key in (
      select l ->> 'idempotency_key' from jsonb_array_elements(p_legs) l
    )
  ) then
    return jsonb_build_object('applied', false, 'duplicate', true);
  end if;

  -- Ensure + lock every touched wallet in a stable order.
  insert into public.wallets (user_id)
    select distinct (l ->> 'user_id')::uuid
    from jsonb_array_elements(p_legs) l
    where l ->> 'user_id' is not null
      and (l ->> 'account') like 'user\_%'
  on conflict (user_id) do nothing;

  perform 1 from public.wallets w
   where w.user_id in (
     select distinct (l ->> 'user_id')::uuid
     from jsonb_array_elements(p_legs) l
     where l ->> 'user_id' is not null and (l ->> 'account') like 'user\_%'
   )
   order by w.user_id
     for update;

  -- Apply legs in caller order, recording balance_after.
  for v_leg in select * from jsonb_array_elements(p_legs) loop
    v_amount    := (v_leg ->> 'amount')::numeric;
    v_account   := v_leg ->> 'account';
    v_direction := v_leg ->> 'direction';
    v_user      := nullif(v_leg ->> 'user_id', '')::uuid;
    v_balance   := null;

    if v_account like 'user\_%' then
      if v_user is null then
        raise exception 'ledger_move: user account leg needs user_id';
      end if;
      v_bucket := case v_account
        when 'user_available'      then 'available_balance'
        when 'user_held'           then 'held_balance'
        when 'user_pending_payout' then 'pending_payout_balance'
        else null end;
      if v_bucket is null then
        raise exception 'ledger_move: unknown user account %', v_account;
      end if;
      -- Dynamic bucket update; insufficient funds abort the tx.
      execute format(
        'update public.wallets set %I = %I + $1,
           lifetime_topups = lifetime_topups + $2,
           lifetime_withdrawals = lifetime_withdrawals + $3
         where user_id = $4 and %I + $1 >= 0
           and lifetime_topups + $2 >= 0 and lifetime_withdrawals + $3 >= 0
         returning %I', v_bucket, v_bucket, v_bucket, v_bucket)
        into v_balance
        using (case when v_direction = 'credit' then v_amount else -v_amount end),
              coalesce((v_leg ->> 'lifetime_topups_delta')::numeric, 0),
              coalesce((v_leg ->> 'lifetime_withdrawals_delta')::numeric, 0),
              v_user;
      if v_balance is null then
        raise exception 'insufficient_funds: % % for user %', v_account, v_amount, v_user
          using errcode = 'P0001';
      end if;
    end if;

    insert into public.ledger_entries (
      user_id, deal_id, account, entry_type, direction, amount,
      balance_after, reference_type, reference_id, idempotency_key, metadata
    ) values (
      v_user,
      nullif(v_leg ->> 'deal_id', '')::uuid,
      v_account,
      v_leg ->> 'entry_type',
      v_direction,
      v_amount,
      v_balance,
      v_leg ->> 'reference_type',
      nullif(v_leg ->> 'reference_id', '')::uuid,
      v_leg ->> 'idempotency_key',
      coalesce(v_leg -> 'metadata', '{}'::jsonb)
    );
  end loop;

  return jsonb_build_object('applied', true, 'duplicate', false);
end;
$$;

-- Server-only: never callable by anon/authenticated clients.
revoke all on function public.ledger_move(jsonb) from public, anon, authenticated;
grant execute on function public.ledger_move(jsonb) to service_role;

-- Table privileges (RLS policies above restrict rows; without
-- these grants PostgREST returns "permission denied" and the
-- client cannot read its own profile after login).
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;

-- ============================================================
-- Store -> Supabase swap (2026-12-23): the app store
-- (lib/store.tsx) now hydrates from and writes through to
-- Supabase when configured. This section adds the policies,
-- guard triggers and SECURITY DEFINER RPCs that flow needs:
-- cross-user notifications, KYC status changes, wallet
-- debits/credits for promotions / due diligence / deal
-- completion+refund, review aggregates and chat creation.
-- Idempotent — safe to re-run.
-- ============================================================

alter table public.listings add column if not exists screenshot_urls text[] not null default '{}';
alter table public.chats add column if not exists support_user_id uuid references public.profiles (id) on delete cascade;
create unique index if not exists chats_support_user_uidx
  on public.chats (support_user_id) where type = 'support' and support_user_id is not null;

-- Admins are agents on every support chat (backfill for chats
-- created before an admin existed; send_chat_message adds agents
-- for new threads). RLS already lets admins read all chats.
insert into public.chat_participants (chat_id, user_id, role)
select c.id, p.id, 'agent'
from public.chats c
cross join public.profiles p
where c.type = 'support' and p.role = 'admin'
on conflict do nothing;

-- Idempotency markers for store RPCs (deal completion/refund).
create table if not exists public.store_sync_markers (
  key        text primary key,
  created_at timestamptz not null default now()
);
alter table public.store_sync_markers enable row level security;
revoke all on public.store_sync_markers from anon, authenticated;
grant all on public.store_sync_markers to service_role;

-- ---- Policies widened for the store flows -------------------
-- Admins may create listings/services for any seller in any
-- status (Admin -> Add Channel); sellers still start pending.
-- No KYC gate on listing (KYC is only for withdrawals).
drop policy if exists "listings_insert_own" on public.listings;
create policy "listings_insert_own"
  on public.listings for insert
  with check (
    public.is_admin()
    or (seller_id = auth.uid() and status = 'pending')  -- no KYC gate; KYC is for withdrawals
  );

-- Sellers may edit their own live listing (price, instant flag,
-- pause...); the guard trigger below protects admin-only fields.
drop policy if exists "listings_update_own_or_admin" on public.listings;
create policy "listings_update_own_or_admin"
  on public.listings for update
  using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());

drop policy if exists "services_insert_own" on public.services;
create policy "services_insert_own"
  on public.services for insert
  with check (public.is_admin() or (seller_id = auth.uid() and status = 'pending'));

drop policy if exists "services_update_own_or_admin" on public.services;
create policy "services_update_own_or_admin"
  on public.services for update
  using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());

-- Deals: instant + service orders start at awaiting_payment;
-- standard/fee-only at pending_seller. Subject must be live
-- and belong to the named seller.
drop policy if exists "deals_insert_buyer" on public.deals;
create policy "deals_insert_buyer"
  on public.deals for insert
  with check (
    buyer_id = auth.uid()
    and buyer_id <> seller_id
    and status in ('pending_seller', 'awaiting_payment')
    and (
      (deal_type <> 'service' and exists (
        select 1 from public.listings
        where id = listing_id and status = 'live' and seller_id = deals.seller_id))
      or
      (deal_type = 'service' and exists (
        select 1 from public.services
        where id = service_id and status = 'live' and seller_id = deals.seller_id))
    )
  );

-- Users may create notifications for themselves; cross-user
-- notifications go through notify_user() below.
drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own"
  on public.notifications for insert
  with check (user_id = auth.uid() or public.is_admin());

-- Admins can post in legacy deal_messages too.
drop policy if exists "messages_insert_party" on public.deal_messages;
create policy "messages_insert_party"
  on public.deal_messages for insert
  with check (
    sender_id = auth.uid()
    and (
      public.is_admin()
      or exists (select 1 from public.deals
                 where id = deal_id and (buyer_id = auth.uid() or seller_id = auth.uid()))
    )
  );

-- Promotions / due-diligence rows are created only by their
-- RPCs (which debit the wallet atomically) or by admins.
drop policy if exists "promotions_insert_own" on public.promotions;
drop policy if exists "due_diligence_insert_own" on public.due_diligence_requests;

-- Wallet bootstrap safety net (ensureProfile) — zero balances only.
drop policy if exists "wallets_insert_own" on public.wallets;
create policy "wallets_insert_own"
  on public.wallets for insert
  with check (user_id = auth.uid() and available_balance = 0 and held_balance = 0 and pending_payout_balance = 0);

-- ---- Guard triggers -----------------------------------------
-- Plain (non-definer) functions: current_user is 'authenticated'
-- for direct client writes, 'postgres' inside the SECURITY
-- DEFINER RPCs below, 'service_role' for server API routes.
create or replace function public.guard_profile_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.role not in ('buyer', 'seller') then new.role := 'buyer'; end if;
    new.kyc_status := 'not_submitted';
    new.rating := 0; new.rating_score := 0; new.review_count := 0;
    new.badges := '{}'; new.deals_closed := 0; new.channels_sold := 0;
    new.services_sold := 0; new.balance := 0;
    return new;
  end if;
  if new.id <> old.id or new.email <> old.email
     or new.username is distinct from old.username
     or new.role <> old.role or new.kyc_status <> old.kyc_status
     or new.rating <> old.rating or new.rating_score <> old.rating_score
     or new.review_count <> old.review_count or new.badges <> old.badges
     or new.deals_closed <> old.deals_closed
     or new.channels_sold <> old.channels_sold
     or new.services_sold <> old.services_sold
     or new.balance <> old.balance
     or new.member_since <> old.member_since
     or new.avg_response_hours <> old.avg_response_hours
     or new.on_time_delivery <> old.on_time_delivery then
    raise exception 'protected profile fields can only be changed by an admin';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_write on public.profiles;
create trigger profiles_guard_write before insert or update on public.profiles
  for each row execute function public.guard_profile_write();

create or replace function public.guard_listing_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.featured := false; new.verified := false; new.ownership_verified := false;
    new.recommended_until := null; new.pinned_until := null;
    new.good_price_until := null; new.auto_update_until := null;
    new.performance_score := null;
    return new;
  end if;
  if new.seller_id <> old.seller_id then
    raise exception 'listing seller cannot be changed';
  end if;
  if new.featured <> old.featured or new.verified <> old.verified or new.ownership_verified <> old.ownership_verified then
    raise exception 'featured/verified can only be changed by an admin';
  end if;
  if new.status <> old.status and new.status not in ('pending', 'paused')
     and not (old.status = 'paused' and new.status = 'live') then
    raise exception 'only an admin can approve, reject or mark a listing sold';
  end if;
  if new.recommended_until is distinct from old.recommended_until
     or new.pinned_until is distinct from old.pinned_until
     or new.good_price_until is distinct from old.good_price_until
     or new.auto_update_until is distinct from old.auto_update_until
     or new.performance_score is distinct from old.performance_score then
    raise exception 'promotion windows change only through a promotion purchase';
  end if;
  return new;
end;
$$;
drop trigger if exists listings_guard_write on public.listings;
create trigger listings_guard_write before insert or update on public.listings
  for each row execute function public.guard_listing_write();

create or replace function public.guard_service_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.rating := 0; new.review_count := 0; new.deals := 0;
    return new;
  end if;
  if new.seller_id <> old.seller_id or new.rating <> old.rating
     or new.review_count <> old.review_count or new.deals <> old.deals then
    raise exception 'protected service fields can only be changed by an admin';
  end if;
  if new.status <> old.status and new.status not in ('pending', 'paused')
     and not (old.status = 'paused' and new.status = 'live') then
    raise exception 'only an admin can approve or reject a service';
  end if;
  return new;
end;
$$;
drop trigger if exists services_guard_write on public.services;
create trigger services_guard_write before insert or update on public.services
  for each row execute function public.guard_service_write();

create or replace function public.guard_deal_write()
returns trigger language plpgsql set search_path = public as $$
declare
  v_tiers jsonb; v_min numeric; v_tier jsonb; v_percent numeric;
begin
  if tg_op = 'INSERT' then
    -- Snapshot the buyer-pays fee from site_settings, never the client.
    select fee_tiers, min_fee into v_tiers, v_min from public.site_settings where id = 1;
    v_percent := 7;
    if v_tiers is not null then
      for v_tier in select * from jsonb_array_elements(v_tiers)
                    order by (value ->> 'over')::numeric desc loop
        if new.price > (v_tier ->> 'over')::numeric then
          v_percent := (v_tier ->> 'percent')::numeric;
          exit;
        end if;
      end loop;
    end if;
    new.fee_rate := v_percent;
    new.fee := greatest(coalesce(v_min, 10), round(new.price * v_percent / 100, 2));
    new.buyer_fee := new.fee; new.seller_fee := 0; new.fee_payer := 'buyer';
    return new;
  end if;
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if new.buyer_id <> old.buyer_id or new.seller_id <> old.seller_id
     or new.listing_id is distinct from old.listing_id
     or new.service_id is distinct from old.service_id
     or new.price <> old.price or new.fee <> old.fee
     or new.deal_type <> old.deal_type then
    raise exception 'deal parties, subject and price are immutable';
  end if;
  if new.status <> old.status and not (
       (auth.uid() = old.seller_id and old.status = 'pending_seller' and new.status in ('awaiting_payment', 'cancelled'))
    or (old.status = 'awaiting_payment' and new.status = 'cancelled')
    or (auth.uid() = old.seller_id and old.status = 'payment_held' and new.status = 'service_in_progress')
    or (auth.uid() = old.seller_id and old.status in ('payment_held', 'service_in_progress') and new.status = 'service_delivered')
    or ((auth.uid() = old.buyer_id or (old.auto_complete_at is not null and old.auto_complete_at <= now()))
      and old.status = 'service_delivered' and new.status = 'completed')
    or (auth.uid() = old.buyer_id and old.status = 'transfer_waiting' and new.status = 'buyer_confirmed')
  ) then
    raise exception 'this deal step can only be advanced by an admin';
  end if;
  return new;
end;
$$;
drop trigger if exists deals_guard_write on public.deals;
create trigger deals_guard_write before insert or update on public.deals
  for each row execute function public.guard_deal_write();

create or replace function public.guard_review_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'published'; new.sample := false;
  end if;
  return new;
end;
$$;
drop trigger if exists reviews_guard_write on public.reviews;
create trigger reviews_guard_write before insert or update on public.reviews
  for each row execute function public.guard_review_write();

-- Favourites have no FK to their target; clean them up on delete.
create or replace function public.cleanup_favourites()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.favourites
   where target_id = old.id
     and target_type = case when tg_table_name = 'listings' then 'listing' else 'service' end;
  return old;
end;
$$;
drop trigger if exists listings_cleanup_favourites on public.listings;
create trigger listings_cleanup_favourites before delete on public.listings
  for each row execute function public.cleanup_favourites();
drop trigger if exists services_cleanup_favourites on public.services;
create trigger services_cleanup_favourites before delete on public.services
  for each row execute function public.cleanup_favourites();

-- ---- RPC: cross-user notifications ---------------------------
create or replace function public.notify_user(
  p_id uuid, p_user_id uuid, p_title text, p_body text, p_link text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'not signed in'; end if;
  if not (
       p_user_id = v_caller
    or public.is_admin()
    or exists (select 1 from public.profiles where id = p_user_id and role = 'admin')
    or exists (select 1 from public.deals
               where (buyer_id = v_caller and seller_id = p_user_id)
                  or (seller_id = v_caller and buyer_id = p_user_id))
    or exists (select 1 from public.due_diligence_requests r
               join public.listings l on l.id = r.listing_id
               where r.requester_id = v_caller and l.seller_id = p_user_id)
    or exists (select 1 from public.reviews
               where author_id = v_caller and target_type = 'seller' and target_id = p_user_id)
  ) then
    raise exception 'not allowed to notify this user';
  end if;
  insert into public.notifications (id, user_id, title, body, link)
  values (coalesce(p_id, gen_random_uuid()), p_user_id, p_title, coalesce(p_body, ''), p_link)
  on conflict (id) do nothing;
  return p_id;
end;
$$;

-- ---- RPC: KYC submit / decide --------------------------------
create or replace function public.submit_kyc(
  p_full_name text, p_id_type text, p_id_number text, p_country text
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.kyc_submissions (user_id, full_name, id_type, id_number, country, status)
  values (auth.uid(), p_full_name, p_id_type, p_id_number, coalesce(p_country, ''), 'pending')
  returning id into v_id;
  update public.profiles set kyc_status = 'pending' where id = auth.uid();
  return v_id;
end;
$$;

create or replace function public.decide_kyc(p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.kyc_submissions
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = auth.uid()
   where id = (select id from public.kyc_submissions
               where user_id = p_user_id and status = 'pending'
               order by submitted_at desc limit 1);
  update public.profiles
     set kyc_status = case when p_approve then 'approved' else 'rejected' end
   where id = p_user_id;
end;
$$;

-- ---- RPC: review rating aggregates ---------------------------
create or replace function public.recompute_review_aggregates(p_target_type text, p_target_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_rating numeric; v_count integer; v_deals integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select coalesce(round(avg(rating)::numeric, 1), 0), count(*)
    into v_rating, v_count
    from public.reviews
   where target_type = p_target_type and target_id = p_target_id and status = 'published';
  if p_target_type = 'seller' then
    select deals_closed into v_deals from public.profiles where id = p_target_id;
    update public.profiles
       set rating = v_rating, review_count = v_count,
           rating_score = least(100, greatest(0,
             round((v_rating / 5) * 80 + least(20, coalesce(v_deals, 0) * 0.5))::integer))
     where id = p_target_id;
  elsif p_target_type = 'service' then
    update public.services set rating = v_rating, review_count = v_count where id = p_target_id;
  end if;
end;
$$;

-- ---- Wallet helpers (internal; called by RPCs below) ---------
create or replace function public.wallet_debit_available(
  p_user_id uuid, p_amount numeric, p_entry_type text,
  p_reference_type text, p_reference_id uuid, p_key text, p_credit_account text
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_balance numeric;
begin
  if p_amount <= 0 then return false; end if;
  if exists (select 1 from public.ledger_entries where idempotency_key = p_key) then
    return false;
  end if;
  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  update public.wallets
     set available_balance = available_balance - p_amount
   where user_id = p_user_id and available_balance >= p_amount
   returning available_balance into v_balance;
  if v_balance is null then raise exception 'insufficient_balance'; end if;
  insert into public.ledger_entries
    (user_id, account, entry_type, direction, amount, balance_after, reference_type, reference_id, idempotency_key)
  values
    (p_user_id, 'user_available', p_entry_type, 'debit', p_amount, v_balance, p_reference_type, p_reference_id, p_key),
    (null, p_credit_account, p_entry_type, 'credit', p_amount, null, p_reference_type, p_reference_id, p_key || ':credit');
  return true;
end;
$$;

create or replace function public.wallet_credit_available(
  p_user_id uuid, p_amount numeric, p_entry_type text,
  p_reference_type text, p_reference_id uuid, p_key text, p_debit_account text
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_balance numeric;
begin
  if p_amount <= 0 then return false; end if;
  if exists (select 1 from public.ledger_entries where idempotency_key = p_key) then
    return false;
  end if;
  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  update public.wallets
     set available_balance = available_balance + p_amount
   where user_id = p_user_id
   returning available_balance into v_balance;
  insert into public.ledger_entries
    (user_id, account, entry_type, direction, amount, balance_after, reference_type, reference_id, idempotency_key)
  values
    (null, p_debit_account, p_entry_type, 'debit', p_amount, null, p_reference_type, p_reference_id, p_key || ':debit'),
    (p_user_id, 'user_available', p_entry_type, 'credit', p_amount, v_balance, p_reference_type, p_reference_id, p_key);
  return true;
end;
$$;
revoke all on function public.wallet_debit_available(uuid, numeric, text, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.wallet_credit_available(uuid, numeric, text, text, uuid, text, text) from public, anon, authenticated;

-- ---- RPC: admin balance grant / refunds ----------------------
create or replace function public.wallet_credit_admin(
  p_user_id uuid, p_amount numeric, p_entry_type text,
  p_reference_type text, p_reference_id uuid, p_key text
) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_entry_type not in ('admin_grant', 'due_diligence_refund', 'refund', 'adjustment') then
    raise exception 'invalid entry type';
  end if;
  return public.wallet_credit_available(
    p_user_id, p_amount, p_entry_type, p_reference_type, p_reference_id, p_key, 'external');
end;
$$;

-- ---- RPC: promotion purchase / admin grant -------------------
create or replace function public.apply_promotion(
  p_id uuid, p_listing_id uuid, p_type text, p_granted_by text, p_windows jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_seller uuid; v_caller uuid := auth.uid();
begin
  if v_caller is null then raise exception 'not signed in'; end if;
  v_price := case p_type
    when 'recommended' then 20 when 'max_fire' then 100
    when 'good_price' then 10 when 'performance_review' then 15
    when 'auto_update' then 15 else null end;
  if v_price is null then raise exception 'unknown promotion type'; end if;
  select seller_id into v_seller from public.listings where id = p_listing_id;
  if v_seller is null then raise exception 'listing not found'; end if;
  if p_granted_by = 'admin' then
    if not public.is_admin() then raise exception 'admin only'; end if;
    v_price := 0;
  else
    if v_seller <> v_caller and not public.is_admin() then
      raise exception 'you can only promote your own listings';
    end if;
    perform public.wallet_debit_available(
      v_caller, v_price, 'promotion', 'promotion', p_id,
      'promotion:' || p_id::text || ':debit', 'platform_fees');
  end if;
  insert into public.promotions (id, listing_id, user_id, type, price, starts_at, ends_at, granted_by)
  values (p_id, p_listing_id, v_caller, p_type, v_price, now(),
          nullif(p_windows ->> 'endsAt', '')::timestamptz, p_granted_by)
  on conflict (id) do nothing;
  update public.listings set
    recommended_until = coalesce(nullif(p_windows ->> 'recommendedUntil', '')::timestamptz, recommended_until),
    pinned_until      = coalesce(nullif(p_windows ->> 'pinnedUntil', '')::timestamptz, pinned_until),
    good_price_until  = coalesce(nullif(p_windows ->> 'goodPriceUntil', '')::timestamptz, good_price_until),
    auto_update_until = coalesce(nullif(p_windows ->> 'autoUpdateUntil', '')::timestamptz, auto_update_until),
    performance_score = coalesce(nullif(p_windows ->> 'performanceScore', '')::integer, performance_score),
    bumped_at         = coalesce(nullif(p_windows ->> 'bumpedAt', '')::timestamptz, bumped_at)
  where id = p_listing_id;
  return p_id;
end;
$$;

-- ---- RPC: due-diligence request ------------------------------
create or replace function public.request_due_diligence(p_id uuid, p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_listing public.listings%rowtype; v_free boolean; v_price numeric;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v_listing from public.listings where id = p_listing_id;
  if not found then raise exception 'listing not found'; end if;
  if v_listing.verified then raise exception 'listing is already verified'; end if;
  if exists (select 1 from public.due_diligence_requests
             where listing_id = p_listing_id and status in ('requested', 'in_progress')) then
    raise exception 'a report for this listing is already in progress';
  end if;
  v_free := v_listing.monetized and v_listing.price >= 500;
  v_price := case when v_free then 0 else 100 end;
  if v_price > 0 then
    perform public.wallet_debit_available(
      auth.uid(), v_price, 'due_diligence', 'due_diligence', p_id,
      'due-diligence:' || p_id::text || ':debit', 'platform_fees');
  end if;
  insert into public.due_diligence_requests (id, listing_id, requester_id, price, free, status)
  values (p_id, p_listing_id, auth.uid(), v_price, v_free, 'requested')
  on conflict (id) do nothing;
  return jsonb_build_object('id', p_id, 'price', v_price, 'free', v_free);
end;
$$;

-- ---- RPC: deal completion / refund money + stats -------------
create or replace function public.apply_deal_completion(p_deal_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_deal public.deals%rowtype; v_seller_amount numeric; v_held numeric;
  v_balance numeric;
begin
  select * into v_deal from public.deals where id = p_deal_id;
  if not found then raise exception 'deal not found'; end if;
  if auth.uid() is null or (auth.uid() not in (v_deal.buyer_id, v_deal.seller_id) and not public.is_admin()) then
    raise exception 'only a deal party or an admin can apply completion';
  end if;
  if v_deal.status <> 'completed' then raise exception 'deal is not completed'; end if;
  insert into public.store_sync_markers (key)
  values ('deal:' || p_deal_id::text || ':completion')
  on conflict (key) do nothing;
  if not found then return false; end if;

  update public.profiles set
    deals_closed = deals_closed + 1,
    channels_sold = channels_sold + case when v_deal.deal_type = 'service' then 0 else 1 end,
    services_sold = services_sold + case when v_deal.deal_type = 'service' then 1 else 0 end
  where id = v_deal.seller_id;
  update public.profiles set deals_closed = deals_closed + 1 where id = v_deal.buyer_id;
  if v_deal.deal_type = 'service' and v_deal.service_id is not null then
    update public.services set deals = deals + 1 where id = v_deal.service_id;
  elsif v_deal.listing_id is not null then
    update public.listings set status = 'sold' where id = v_deal.listing_id;
  end if;

  v_seller_amount := case when v_deal.deal_type = 'fee_only' then 0
                          else v_deal.price - v_deal.seller_fee end;
  if exists (select 1 from public.ledger_entries
             where idempotency_key = 'deal:' || p_deal_id::text || ':hold:buyer-held') then
    -- Balance-funded deal: move the hold to seller pending-payout
    -- (same idempotency keys as the server escrow service).
    v_held := case when v_deal.deal_type = 'fee_only' then v_deal.fee
                   else v_deal.price + v_deal.buyer_fee end;
    if not exists (select 1 from public.ledger_entries
                   where idempotency_key = 'deal:' || p_deal_id::text || ':complete:buyer-held') then
      insert into public.wallets (user_id) values (v_deal.buyer_id), (v_deal.seller_id)
      on conflict (user_id) do nothing;
      update public.wallets set held_balance = held_balance - v_held
       where user_id = v_deal.buyer_id and held_balance >= v_held
       returning held_balance into v_balance;
      if v_balance is null then raise exception 'insufficient held balance'; end if;
      insert into public.ledger_entries
        (user_id, deal_id, account, entry_type, direction, amount, balance_after, reference_type, reference_id, idempotency_key)
      values (v_deal.buyer_id, p_deal_id, 'user_held', 'escrow_release', 'debit', v_held,
              v_balance, 'deal', p_deal_id, 'deal:' || p_deal_id::text || ':complete:buyer-held');
      if v_seller_amount > 0 then
        update public.wallets set pending_payout_balance = pending_payout_balance + v_seller_amount
         where user_id = v_deal.seller_id returning pending_payout_balance into v_balance;
        insert into public.ledger_entries
          (user_id, deal_id, account, entry_type, direction, amount, balance_after, reference_type, reference_id, idempotency_key)
        values (v_deal.seller_id, p_deal_id, 'user_pending_payout', 'payout_hold', 'credit',
                v_seller_amount, v_balance, 'deal', p_deal_id,
                'deal:' || p_deal_id::text || ':complete:seller-pending');
      end if;
      if v_deal.fee > 0 then
        insert into public.ledger_entries
          (user_id, deal_id, account, entry_type, direction, amount, reference_type, reference_id, idempotency_key)
        values (null, p_deal_id, 'platform_fees', 'fee', 'credit', v_deal.fee,
                'deal', p_deal_id, 'deal:' || p_deal_id::text || ':complete:platform-fee');
      end if;
    end if;
  elsif v_seller_amount > 0 then
    -- Manual-escrow deal (admin confirmed an off-balance payment):
    -- credit the seller's available balance.
    perform public.wallet_credit_available(
      v_deal.seller_id, v_seller_amount, 'escrow_release', 'deal', p_deal_id,
      'deal:' || p_deal_id::text || ':manual-seller-credit', 'external');
  end if;
  return true;
end;
$$;

create or replace function public.apply_deal_refund(p_deal_id uuid, p_amount numeric)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_deal public.deals%rowtype; v_held numeric; v_balance numeric;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into v_deal from public.deals where id = p_deal_id;
  if not found then raise exception 'deal not found'; end if;
  if v_deal.status <> 'refunded' then raise exception 'deal is not refunded'; end if;
  insert into public.store_sync_markers (key)
  values ('deal:' || p_deal_id::text || ':refund')
  on conflict (key) do nothing;
  if not found then return false; end if;
  if exists (select 1 from public.ledger_entries
             where idempotency_key = 'deal:' || p_deal_id::text || ':hold:buyer-held') then
    v_held := case when v_deal.deal_type = 'fee_only' then v_deal.fee
                   else v_deal.price + v_deal.buyer_fee end;
    update public.wallets set held_balance = held_balance - v_held
     where user_id = v_deal.buyer_id and held_balance >= v_held
     returning held_balance into v_balance;
    if v_balance is null then raise exception 'insufficient held balance'; end if;
    insert into public.ledger_entries
      (user_id, deal_id, account, entry_type, direction, amount, balance_after, reference_type, reference_id, idempotency_key)
    values (v_deal.buyer_id, p_deal_id, 'user_held', 'refund', 'debit', v_held,
            v_balance, 'deal', p_deal_id, 'deal:' || p_deal_id::text || ':refund:buyer-held');
    perform public.wallet_credit_available(
      v_deal.buyer_id, v_held, 'refund', 'deal', p_deal_id,
      'deal:' || p_deal_id::text || ':refund:buyer-available', 'escrow');
  elsif p_amount > 0 then
    if p_amount > v_deal.price + v_deal.buyer_fee then
      raise exception 'refund amount exceeds the escrow amount';
    end if;
    perform public.wallet_credit_available(
      v_deal.buyer_id, p_amount, 'refund', 'deal', p_deal_id,
      'deal:' || p_deal_id::text || ':manual-refund', 'external');
  end if;
  return true;
end;
$$;

-- ---- RPC: chat messages (deal + support threads) -------------
create or replace function public.send_chat_message(p_id uuid, p_thread text, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_caller uuid := auth.uid(); v_chat uuid; v_deal public.deals%rowtype;
  v_support_user uuid;
begin
  if v_caller is null then raise exception 'not signed in'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'empty message'; end if;
  if p_thread like 'support:%' then
    v_support_user := substring(p_thread from 9)::uuid;
    if v_caller <> v_support_user and not public.is_admin() then
      raise exception 'not your support thread';
    end if;
    select id into v_chat from public.chats
     where type = 'support' and support_user_id = v_support_user;
    if v_chat is null then
      insert into public.chats (type, support_user_id, subject)
      values ('support', v_support_user, 'Escrow support') returning id into v_chat;
    end if;
    insert into public.chat_participants (chat_id, user_id, role)
    values (v_chat, v_support_user, 'member')
    on conflict do nothing;
    insert into public.chat_participants (chat_id, user_id, role)
    select v_chat, id, 'agent' from public.profiles where role = 'admin'
    on conflict do nothing;
  else
    select * into v_deal from public.deals where id = p_thread::uuid;
    if not found then raise exception 'deal not found'; end if;
    if v_caller <> v_deal.buyer_id and v_caller <> v_deal.seller_id and not public.is_admin() then
      raise exception 'not a party to this deal';
    end if;
    select id into v_chat from public.chats where type = 'deal' and deal_id = v_deal.id;
    if v_chat is null then
      insert into public.chats (type, deal_id) values ('deal', v_deal.id) returning id into v_chat;
    end if;
    insert into public.chat_participants (chat_id, user_id, role) values
      (v_chat, v_deal.buyer_id, 'buyer'), (v_chat, v_deal.seller_id, 'seller')
    on conflict do nothing;
  end if;
  insert into public.messages (id, chat_id, sender_id, body)
  values (p_id, v_chat, v_caller, trim(p_body))
  on conflict (id) do nothing;
  update public.chats set updated_at = now() where id = v_chat;
  return jsonb_build_object('id', p_id, 'chat_id', v_chat);
end;
$$;

-- RPC execute grants: signed-in users only.
revoke all on function public.notify_user(uuid, uuid, text, text, text) from public, anon;
revoke all on function public.submit_kyc(text, text, text, text) from public, anon;
revoke all on function public.decide_kyc(uuid, boolean) from public, anon;
revoke all on function public.recompute_review_aggregates(text, uuid) from public, anon;
revoke all on function public.wallet_credit_admin(uuid, numeric, text, text, uuid, text) from public, anon;
revoke all on function public.apply_promotion(uuid, uuid, text, text, jsonb) from public, anon;
revoke all on function public.request_due_diligence(uuid, uuid) from public, anon;
revoke all on function public.apply_deal_completion(uuid) from public, anon;
revoke all on function public.apply_deal_refund(uuid, numeric) from public, anon;
revoke all on function public.send_chat_message(uuid, text, text) from public, anon;
grant execute on function public.notify_user(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.submit_kyc(text, text, text, text) to authenticated;
grant execute on function public.decide_kyc(uuid, boolean) to authenticated;
grant execute on function public.recompute_review_aggregates(text, uuid) to authenticated;
grant execute on function public.wallet_credit_admin(uuid, numeric, text, text, uuid, text) to authenticated;
grant execute on function public.apply_promotion(uuid, uuid, text, text, jsonb) to authenticated;
grant execute on function public.request_due_diligence(uuid, uuid) to authenticated;
grant execute on function public.apply_deal_completion(uuid) to authenticated;
grant execute on function public.apply_deal_refund(uuid, numeric) to authenticated;
grant execute on function public.send_chat_message(uuid, text, text) to authenticated;

-- Realtime for cross-browser updates (store reloads on change).
do $$
declare t text;
begin
  foreach t in array array['messages','notifications','listings','services','deals','reviews','blog_posts']
  loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Seller listing cap (also enforced by the UI). Serialize inserts per seller
-- so two concurrent requests cannot both pass the 10-listing check.
create or replace function public.enforce_seller_listing_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.seller_id::text));
  select count(*) into v_count from public.listings where seller_id = new.seller_id and status in ('pending','live','paused');
  if v_count >= 10 then
    raise exception 'listing_limit_reached: sellers may have up to 10 channel listings';
  end if;
  return new;
end;
$$;

drop trigger if exists seller_listing_limit on public.listings;
create trigger seller_listing_limit before insert on public.listings
for each row execute function public.enforce_seller_listing_limit();

-- ---- RPC: public seller badge stats (2026-12-29) ------------
-- Public per-seller completed-sales counts for profile badges
-- (Top seller, Seller of the month, 10+/50+/100+/200+ deals).
-- Deals themselves stay private (party-only RLS); this returns
-- aggregate counts only, no deal details.
create or replace function public.seller_badge_stats()
returns table (seller_id uuid, completed_deals bigint, completed_this_month bigint)
language sql
security definer
set search_path = public
stable
as $$
  select seller_id,
         count(*) as completed_deals,
         count(*) filter (
           where completed_at >= date_trunc('month', now())
         ) as completed_this_month
    from public.deals
   where status = 'completed'
   group by seller_id;
$$;

revoke all on function public.seller_badge_stats() from public;
grant execute on function public.seller_badge_stats() to anon, authenticated;
