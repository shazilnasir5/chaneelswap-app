// Row shapes for supabase/schema.sql (snake_case, as Postgres
// returns them). Mappers in ./mappers.ts convert these to the
// camelCase app shapes in lib/types.ts. Numeric columns come
// back from PostgREST as numbers (or strings for large
// numerics) — mappers coerce with Number().

import type {
  ContentType,
  DealStatus,
  DealType,
  ListingStatus,
  ReviewStatus,
  ReviewTargetType,
  Role,
  ServiceStatus,
} from "../types";

export interface ProfileRow {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: Role;
  country: string;
  kyc_status: "not_submitted" | "pending" | "approved" | "rejected";
  avatar_seed: string;
  avatar_url: string | null;
  rating: number | string;
  rating_score: number;
  review_count: number;
  badges: string[];
  deals_closed: number;
  channels_sold: number;
  services_sold: number;
  member_since: string;
  avg_response_hours: number | string;
  on_time_delivery: number;
  last_active: string;
  online: boolean;
  description: string;
  balance: number | string; // legacy mirror; wallets is authoritative
  created_at: string;
  updated_at: string;
}

/** public.public_profiles view — safe columns only. */
export type PublicProfileRow = Omit<ProfileRow, "email" | "kyc_status" | "balance" | "updated_at">;

export interface ListingRow {
  id: string;
  seller_id: string;
  channel_name: string;
  niche: string;
  language: string;
  country: string;
  subscribers: number;
  monthly_revenue: number | string;
  monthly_views: number;
  monetized: boolean;
  price: number | string;
  description: string;
  analytics_note: string;
  featured: boolean;
  status: ListingStatus;
  total_views: number;
  views_48h: number;
  views_28d: number;
  views_12m: number;
  watch_time_90d: number;
  watch_time_12m: number;
  rpm: number | string;
  revenue_last_year: number | string;
  creation_date: string | null;
  creation_year: number | null;
  last_upload: string | null;
  content_type: ContentType;
  audience_age_from: number;
  audience_age_to: number;
  advanced_features: number;
  strikes: number;
  verified: boolean;
  instant: boolean;
  channel_url: string;
  recommended_until: string | null;
  pinned_until: string | null;
  good_price_until: string | null;
  auto_update_until: string | null;
  performance_score: number | null;
  bumped_at: string;
  screenshot_seeds: string[];
  screenshot_urls?: string[];
  artwork_url: string | null;
  artwork_seed: string;
  artwork_from: string;
  artwork_to: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceRow {
  id: string;
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  description: string;
  price: number | string;
  seller_id: string;
  rating: number | string;
  review_count: number;
  deals: number;
  delivery_days: number;
  artwork_seed: string;
  artwork_from: string;
  artwork_to: string;
  status: ServiceStatus;
  created_at: string;
  updated_at: string;
}

export interface DealRow {
  id: string;
  listing_id: string | null;
  service_id: string | null;
  buyer_id: string;
  seller_id: string;
  price: number | string;
  fee: number | string;
  deal_type: DealType;
  fee_rate: number | string;
  fee_payer: "buyer";
  buyer_fee: number | string;
  seller_fee: number | string;
  status: DealStatus;
  history: { status: DealStatus; at: string; by: string }[];
  delivered_at: string | null;
  auto_complete_at: string | null;
  completed_at: string | null;
  payout_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WalletRow {
  user_id: string;
  currency: "USD";
  available_balance: number | string;
  held_balance: number | string;
  pending_payout_balance: number | string;
  lifetime_topups: number | string;
  lifetime_withdrawals: number | string;
  created_at: string;
  updated_at: string;
}

export type LedgerAccount =
  | "user_available" | "user_held" | "user_pending_payout"
  | "escrow" | "platform_fees" | "external";

export type LedgerEntryType =
  | "topup" | "escrow_hold" | "escrow_release" | "fee"
  | "payout_hold" | "payout_release" | "refund" | "withdrawal"
  | "promotion" | "due_diligence" | "due_diligence_refund"
  | "admin_grant" | "adjustment";

export interface LedgerEntryRow {
  id: string;
  user_id: string | null;
  deal_id: string | null;
  account: LedgerAccount;
  entry_type: LedgerEntryType;
  direction: "debit" | "credit";
  amount: number | string;
  currency: "USD";
  balance_after: number | string | null;
  reference_type: string | null;
  reference_id: string | null;
  idempotency_key: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TopupRow {
  id: string;
  user_id: string;
  provider: "stripe" | "nowpayments" | "manual";
  provider_ref: string | null;
  amount: number | string;
  currency: string;
  crypto_currency: string | null;
  crypto_amount: number | string | null;
  status: "pending" | "processing" | "completed" | "failed" | "expired" | "refunded";
  checkout_url: string | null;
  metadata: Record<string, unknown>;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WithdrawalRow {
  id: string;
  user_id: string;
  method: "card" | "crypto" | "bank" | "payoneer" | "manual";
  amount: number | string;
  fee: number | string;
  net_amount: number | string;
  destination: string;
  crypto_currency: string | null;
  status: "requested" | "approved" | "processing" | "completed" | "rejected" | "cancelled";
  provider: string | null;
  provider_ref: string | null;
  reviewed_by: string | null;
  note: string;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatRow {
  id: string;
  type: "deal" | "support" | "direct";
  deal_id: string | null;
  subject: string;
  created_at: string;
  updated_at: string;
}

export interface ChatParticipantRow {
  chat_id: string;
  user_id: string;
  role: "buyer" | "seller" | "agent" | "member";
  last_read_at: string | null;
  joined_at: string;
}

export interface MessageRow {
  id: string;
  chat_id: string;
  sender_id: string;
  body: string;
  attachments: unknown[];
  created_at: string;
  edited_at: string | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  link: string | null;
  type: string;
  metadata: Record<string, unknown>;
  read: boolean;
  created_at: string;
}

export interface ReviewRow {
  id: string;
  target_type: ReviewTargetType;
  target_id: string;
  author_id: string;
  author_name: string;
  rating: number;
  title: string;
  text: string;
  tags: string[];
  status: ReviewStatus;
  sample: boolean;
  deal_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlogPostRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  topics: string[];
  excerpt: string;
  author: string;
  date: string;
  read_minutes: number;
  tldr: string;
  sections: { heading: string; paragraphs: string[] }[];
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface SiteSettingsRow {
  id: number;
  fee_tiers: { over: number; percent: number }[];
  min_fee: number | string;
  announcement: string;
  support_email: string;
  updated_at: string;
}
