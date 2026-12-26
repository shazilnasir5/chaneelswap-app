// Row <-> app-shape mappers. App shapes are lib/types.ts
// (the same shapes lib/store.tsx uses), so UI code does not
// care whether data came from localStorage or Supabase.

import type {
  AppNotification,
  BlogPost,
  ChatMessage,
  Deal,
  Listing,
  ListingInput,
  Review,
  Service,
  ServiceInput,
  SiteSettings,
  User,
} from "../types";
import type {
  BlogPostRow,
  DealRow,
  ListingRow,
  MessageRow,
  NotificationRow,
  ProfileRow,
  PublicProfileRow,
  ReviewRow,
  ServiceRow,
  SiteSettingsRow,
  WalletRow,
} from "./rows";

const n = (v: number | string | null | undefined): number => (v == null ? 0 : Number(v));

export interface Wallet {
  userId: string;
  currency: "USD";
  availableBalance: number;
  heldBalance: number;
  pendingPayoutBalance: number;
  lifetimeTopups: number;
  lifetimeWithdrawals: number;
  updatedAt: string;
}

export function walletFromRow(r: WalletRow): Wallet {
  return {
    userId: r.user_id,
    currency: r.currency,
    availableBalance: n(r.available_balance),
    heldBalance: n(r.held_balance),
    pendingPayoutBalance: n(r.pending_payout_balance),
    lifetimeTopups: n(r.lifetime_topups),
    lifetimeWithdrawals: n(r.lifetime_withdrawals),
    updatedAt: r.updated_at,
  };
}

/**
 * Profile row -> User. `password` is always "" (Supabase Auth
 * owns credentials). `balance` prefers the wallet's available
 * balance when supplied, else the legacy profiles mirror.
 */
export function userFromProfile(r: ProfileRow, wallet?: WalletRow | null): User {
  return {
    id: r.id,
    name: r.name,
    username: r.username ?? "",
    email: r.email,
    password: "",
    role: r.role,
    country: r.country,
    kycStatus: r.kyc_status,
    createdAt: r.created_at,
    avatarSeed: r.avatar_seed || r.id,
    avatarUrl: r.avatar_url || undefined,
    rating: n(r.rating),
    ratingScore: r.rating_score,
    reviewCount: r.review_count,
    badges: r.badges ?? [],
    dealsClosed: r.deals_closed,
    channelsSold: r.channels_sold,
    servicesSold: r.services_sold,
    memberSince: r.member_since,
    avgResponseHours: n(r.avg_response_hours),
    onTimeDelivery: r.on_time_delivery,
    lastActive: r.last_active,
    online: r.online,
    description: r.description ?? "",
    balance: wallet ? n(wallet.available_balance) : n(r.balance),
  };
}

/** Public seller view -> User with private fields blanked. */
export function userFromPublicProfile(r: PublicProfileRow): User {
  return userFromProfile({
    ...r,
    email: "",
    kyc_status: "not_submitted",
    balance: 0,
    updated_at: r.created_at,
  });
}

export function listingFromRow(r: ListingRow): Listing {
  return {
    id: r.id,
    sellerId: r.seller_id,
    channelName: r.channel_name,
    niche: r.niche,
    language: r.language,
    country: r.country,
    subscribers: r.subscribers,
    monthlyRevenue: n(r.monthly_revenue),
    monthlyViews: r.monthly_views,
    monetized: r.monetized,
    price: n(r.price),
    description: r.description,
    analyticsNote: r.analytics_note,
    featured: r.featured,
    status: r.status,
    createdAt: r.created_at,
    totalViews: n(r.total_views),
    views48h: n(r.views_48h),
    views28d: n(r.views_28d),
    views12m: n(r.views_12m),
    watchTime90d: n(r.watch_time_90d),
    watchTime12m: n(r.watch_time_12m),
    rpm: n(r.rpm),
    revenueLastYear: n(r.revenue_last_year),
    creationDate: r.creation_date ?? "",
    creationYear: r.creation_year ?? 0,
    lastUpload: r.last_upload ?? "",
    contentType: r.content_type,
    audienceAgeFrom: r.audience_age_from,
    audienceAgeTo: r.audience_age_to,
    advancedFeatures: (Math.min(3, Math.max(0, r.advanced_features)) as Listing["advancedFeatures"]),
    strikes: (Math.min(3, Math.max(0, r.strikes)) as Listing["strikes"]),
    verified: r.verified,
    instant: r.instant,
    channelUrl: r.channel_url,
    recommendedUntil: r.recommended_until,
    pinnedUntil: r.pinned_until,
    goodPriceUntil: r.good_price_until,
    autoUpdateUntil: r.auto_update_until,
    performanceScore: r.performance_score,
    bumpedAt: r.bumped_at,
    screenshotSeeds: r.screenshot_seeds ?? [],
    screenshotUrls: r.screenshot_urls?.length ? r.screenshot_urls : undefined,
    artworkUrl: r.artwork_url ?? undefined,
    artworkSeed: r.artwork_seed,
    artworkFrom: r.artwork_from,
    artworkTo: r.artwork_to,
  };
}

/** ListingInput (+ seller) -> insert payload. Undefined fields are dropped so DB defaults apply. */
export function listingToRow(sellerId: string, d: ListingInput): Record<string, unknown> {
  return prune({
    seller_id: sellerId,
    channel_name: d.channelName,
    niche: d.niche,
    language: d.language,
    country: d.country,
    subscribers: d.subscribers,
    monthly_revenue: d.monthlyRevenue,
    monthly_views: d.monthlyViews,
    monetized: d.monetized,
    price: d.price,
    description: d.description,
    analytics_note: d.analyticsNote,
    total_views: d.totalViews,
    views_48h: d.views48h,
    views_28d: d.views28d,
    views_12m: d.views12m,
    watch_time_90d: d.watchTime90d,
    watch_time_12m: d.watchTime12m,
    rpm: d.rpm,
    revenue_last_year: d.revenueLastYear,
    creation_date: d.creationDate || undefined,
    creation_year: d.creationYear || undefined,
    last_upload: d.lastUpload || undefined,
    content_type: d.contentType,
    audience_age_from: d.audienceAgeFrom,
    audience_age_to: d.audienceAgeTo,
    advanced_features: d.advancedFeatures,
    strikes: d.strikes,
    verified: d.verified,
    instant: d.instant,
    channel_url: d.channelUrl,
    screenshot_seeds: d.screenshotSeeds,
    screenshot_urls: d.screenshotUrls,
    artwork_url: d.artworkUrl,
    artwork_seed: d.artworkSeed,
    artwork_from: d.artworkFrom,
    artwork_to: d.artworkTo,
  });
}

export function serviceFromRow(r: ServiceRow): Service {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category,
    title: r.title,
    excerpt: r.excerpt,
    description: r.description,
    price: n(r.price),
    sellerId: r.seller_id,
    rating: n(r.rating),
    reviewCount: r.review_count,
    deals: r.deals,
    deliveryDays: r.delivery_days,
    artworkSeed: r.artwork_seed,
    artworkFrom: r.artwork_from,
    artworkTo: r.artwork_to,
    status: r.status,
    createdAt: r.created_at,
  };
}

export function serviceToRow(sellerId: string, slug: string, d: ServiceInput): Record<string, unknown> {
  return prune({
    seller_id: sellerId,
    slug,
    category: d.category,
    title: d.title,
    excerpt: d.excerpt,
    description: d.description,
    price: d.price,
    delivery_days: d.deliveryDays,
    artwork_seed: d.artworkSeed,
    artwork_from: d.artworkFrom,
    artwork_to: d.artworkTo,
  });
}

export function dealFromRow(r: DealRow): Deal {
  return {
    id: r.id,
    listingId: r.listing_id ?? "",
    serviceId: r.service_id ?? undefined,
    buyerId: r.buyer_id,
    sellerId: r.seller_id,
    price: n(r.price),
    fee: n(r.fee),
    type: r.deal_type,
    feeRate: n(r.fee_rate),
    feePayer: "buyer",
    buyerFee: n(r.buyer_fee),
    sellerFee: n(r.seller_fee),
    status: r.status,
    createdAt: r.created_at,
    completedAt: r.completed_at ?? undefined,
    payoutAt: r.payout_at ?? undefined,
    deliveredAt: r.delivered_at ?? undefined,
    autoCompleteAt: r.auto_complete_at ?? undefined,
    history: r.history ?? [],
  };
}

/**
 * Message row -> ChatMessage. dealId carries the chat id in
 * Phase 2 (the store keyed messages by deal/support thread);
 * chat-aware UI should use chats repository rows directly.
 */
export function messageFromRow(r: MessageRow): ChatMessage {
  return { id: r.id, dealId: r.chat_id, senderId: r.sender_id, text: r.body, at: r.created_at };
}

export function notificationFromRow(r: NotificationRow): AppNotification {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    body: r.body,
    at: r.created_at,
    read: r.read,
    link: r.link ?? undefined,
  };
}

export function reviewFromRow(r: ReviewRow): Review {
  return {
    id: r.id,
    targetType: r.target_type,
    targetId: r.target_id,
    authorId: r.author_id,
    authorName: r.author_name,
    rating: r.rating,
    title: r.title,
    text: r.text,
    tags: r.tags ?? [],
    status: r.status,
    sample: r.sample,
    dealId: r.deal_id ?? undefined,
    createdAt: r.created_at,
  };
}

export function blogPostFromRow(r: BlogPostRow): BlogPost {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    category: r.category,
    topics: r.topics ?? [],
    excerpt: r.excerpt,
    author: r.author,
    date: r.date,
    readMinutes: r.read_minutes,
    tldr: r.tldr,
    sections: r.sections ?? [],
    published: r.published,
  };
}

export function settingsFromRow(r: SiteSettingsRow): SiteSettings {
  return {
    feeTiers: r.fee_tiers ?? [],
    minFee: n(r.min_fee),
    announcement: r.announcement,
    supportEmail: r.support_email,
  };
}

function prune(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}
