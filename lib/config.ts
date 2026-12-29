// ============================================================
// ChaneelSwap — central site configuration
// Change the brand name, colors, contact details and fee tiers
// here and they update across the whole website.
// ============================================================

import type {
  ContentType,
  Deal,
  FeePayer,
  Listing,
  PromotionType,
  Review,
  User,
} from "./types";

export const siteConfig = {
  name: "ChaneelSwap",
  tagline: "Buy and sell YouTube channels with escrow-protected payments.",
  supportEmail: "support@chaneelswap.com",
  // Display name of the support agent shown in Chats.
  supportAgentName: "ChaneelSwap Support",
  // Company details shown in the footer — replace with the client's real details.
  companyName: "NovaBridge Digital Media",
  companyAddress: "447 Broadway, 2nd Floor, Suite 112, New York, NY 10013, United States",
  // Community / social links (placeholders — set the real URLs before launch).
  telegramUrl: "https://t.me/chaneelswap",
  // Google "Preferred Sources" add link for this domain.
  preferredSourcesUrl: "https://www.google.com/preferences/source?q=chaneelswap.vercel.app",
  // Brand colors (blue palette)
  colors: {
    primary: "#2952FF",
    accent: "#135DFB",
    secondary: "#135DFB", // legacy alias of accent
    navy: "#0B1323",
  },
  // Logo files live in /public
  logoLight: "/logo-light.png",
  logoDark: "/logo-dark.png",
  icon: "/icon.png",
  // Escrow transfer waiting period (days) — matches the 7-day
  // ownership transfer window used by YouTube Brand Accounts.
  transferWaitDays: 7,
  // Days after deal completion before the seller is paid out.
  payoutDelayDays: 7,
  // Service deals auto-complete this many days after delivery.
  serviceAutoCompleteDays: 3,
  // Due-diligence report price; free for monetized listings at/above the threshold.
  dueDiligencePrice: 100,
  dueDiligenceFreeMinPrice: 500,
};

// ------------------------------------------------------------
// Fees — amount-based tiers, buyer pays on top of the price.
// 7% under $1,000 · 5% over $1,000 · 4% over $10,000 ·
// 3.5% over $20,000 · minimum fee $10. Listing/selling is free;
// the seller receives the full listed price. Admins can edit the
// tier percentages and minimum in the admin panel.
// ------------------------------------------------------------
export interface FeeTier {
  over: number; // deal price must be greater than this (USD)
  percent: number; // fee percentage
}

export const defaultFeeTiers: FeeTier[] = [
  { over: 20000, percent: 3.5 },
  { over: 10000, percent: 4 },
  { over: 1000, percent: 5 },
  { over: 0, percent: 7 },
];
export const defaultMinFee = 10;
export const minFeeUsd = defaultMinFee;

/** Human label for a tier's price band, e.g. "Over $10,000". */
export function feeTierBandLabel(tier: FeeTier): string {
  return tier.over > 0 ? `Over $${tier.over.toLocaleString("en-US")}` : "Under $1,000";
}

export interface FeeBreakdown {
  rate: number; // percent applied
  fee: number; // total fee (USD), paid by the buyer
  buyerFee: number;
  sellerFee: number; // always 0 — seller pays nothing
  buyerTotal: number; // price + fee
  sellerReceives: number; // full price
  payer: FeePayer; // always "buyer"
}

export interface CalculateFeeOptions {
  tiers?: FeeTier[];
  minFee?: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Fee percentage for a deal price under the amount tiers. */
export function feePercent(price: number, tiers: FeeTier[] = defaultFeeTiers): number {
  const sorted = [...tiers].sort((a, b) => b.over - a.over);
  const tier = sorted.find((t) => price > t.over) ?? sorted[sorted.length - 1];
  return tier.percent;
}

/** Fee amount for a price (amount tiers, minimum applied). */
export function calcFee(price: number, tiers: FeeTier[] = defaultFeeTiers, minFee: number = defaultMinFee): number {
  return Math.max(minFee, round2((price * feePercent(price, tiers)) / 100));
}

/**
 * Full fee calculation: the buyer pays the fee on top of the price,
 * the seller receives the full listed price.
 */
export function calculateFee(price: number, opts: CalculateFeeOptions = {}): FeeBreakdown {
  const tiers = opts.tiers?.length ? opts.tiers : defaultFeeTiers;
  const minFee = opts.minFee ?? defaultMinFee;
  const rate = feePercent(price, tiers);
  const fee = Math.max(minFee, round2((price * rate) / 100));
  return {
    rate,
    fee,
    buyerFee: fee,
    sellerFee: 0,
    buyerTotal: round2(price + fee),
    sellerReceives: round2(price),
    payer: "buyer",
  };
}

// ------------------------------------------------------------
// Promotions catalog (seller-paid listing boosts)
// ------------------------------------------------------------
export interface PromotionInfo {
  type: PromotionType;
  label: string;
  price: number; // USD
  days: number; // 0 = one-time
  blurb: string;
}

export const PROMOTION_CATALOG: Record<PromotionType, PromotionInfo> = {
  recommended: {
    type: "recommended",
    label: "Be in Top",
    price: 20,
    days: 7,
    blurb: "Recommended badge and top placement for 7 days.",
  },
  max_fire: {
    type: "max_fire",
    label: "MAX FIRE Pin",
    price: 100,
    days: 7,
    blurb: "Pinned above every other listing for 7 days, plus a free Performance Score Review and 5 days of Good Price.",
  },
  good_price: {
    type: "good_price",
    label: "Good Price",
    price: 10,
    days: 5,
    blurb: "Good Price badge on your card for 5 days.",
  },
  performance_review: {
    type: "performance_review",
    label: "Performance Score Review",
    price: 15,
    days: 0,
    blurb: "We score your channel 0–100. Scores of 80+ rank higher in Featured.",
  },
  auto_update: {
    type: "auto_update",
    label: "Auto-Update",
    price: 15,
    days: 5,
    blurb: "Your listing is bumped back to the top every day for 5 days.",
  },
};

export const PROMOTION_TYPES = Object.keys(PROMOTION_CATALOG) as PromotionType[];

// ------------------------------------------------------------
// Listing ordering: pinned → recommended → performance score → recency
// ------------------------------------------------------------
function activeUntil(until: string | null, at: Date): boolean {
  return until !== null && new Date(until).getTime() > at.getTime();
}

export function isPinned(listing: Listing, at: Date = new Date()): boolean {
  return activeUntil(listing.pinnedUntil, at);
}
export function isRecommended(listing: Listing, at: Date = new Date()): boolean {
  return activeUntil(listing.recommendedUntil, at);
}
export function hasGoodPrice(listing: Listing, at: Date = new Date()): boolean {
  return activeUntil(listing.goodPriceUntil, at);
}
export function isAutoUpdating(listing: Listing, at: Date = new Date()): boolean {
  return activeUntil(listing.autoUpdateUntil, at);
}

/** Comparator for the default "Featured" ordering. */
export function compareListings(a: Listing, b: Listing, at: Date = new Date()): number {
  const pin = Number(isPinned(b, at)) - Number(isPinned(a, at));
  if (pin !== 0) return pin;
  const rec = Number(isRecommended(b, at)) - Number(isRecommended(a, at));
  if (rec !== 0) return rec;
  const score = (b.performanceScore ?? -1) - (a.performanceScore ?? -1);
  if (score !== 0) return score;
  return new Date(b.bumpedAt).getTime() - new Date(a.bumpedAt).getTime();
}

/** Returns a new array sorted in Featured order (pinned → recommended → score → recency). */
export function sortListings(listings: Listing[], at: Date = new Date()): Listing[] {
  return [...listings].sort((a, b) => compareListings(a, b, at));
}

/** Deterministic 0–100 performance score from a listing's analytics. */
export function computePerformanceScore(listing: Listing): number {
  let score = 40;
  const monthlyAvg12m = listing.views12m / 12;
  if (monthlyAvg12m > 0) {
    const growth = listing.views28d / monthlyAvg12m; // >1 = growing
    score += Math.max(-15, Math.min(25, (growth - 1) * 30));
  }
  score += Math.min(10, (Math.min(listing.rpm, 25) / 25) * 10);
  if (listing.monthlyRevenue > 0) score += Math.min(10, Math.log10(listing.monthlyRevenue + 1) * 3);
  if (listing.monetized) score += 5;
  score += listing.advancedFeatures * 2;
  score -= listing.strikes * 12;
  const daysSinceUpload = (Date.now() - new Date(listing.lastUpload).getTime()) / 86_400_000;
  if (daysSinceUpload <= 7) score += 5;
  else if (daysSinceUpload <= 30) score += 2;
  else if (daysSinceUpload > 180) score -= 8;
  return Math.max(5, Math.min(98, Math.round(score)));
}

// ------------------------------------------------------------
// Seller badges
// ------------------------------------------------------------
export interface SellerBadge {
  id: string;
  label: string;
  description: string;
}

export const SELLER_BADGES: SellerBadge[] = [
  { id: "top_seller", label: "Top Seller", description: "Among the highest-rated sellers on ChaneelSwap." },
  { id: "premium", label: "Premium", description: "Premium seller — lower escrow fees on their deals." },
  { id: "verified_seller", label: "Verified Seller", description: "Identity verified and channels checked by our team." },
  { id: "trusted", label: "Trusted", description: "Consistently smooth, dispute-free deals." },
  { id: "fast_responder", label: "Fast Responder", description: "Usually replies within a few hours." },
  { id: "service_pro", label: "Service Pro", description: "Delivers creator services on time, every time." },
  { id: "rising_star", label: "Rising Star", description: "New seller with excellent early reviews." },
  { id: "veteran", label: "Veteran", description: "Long-standing member of the marketplace." },
];

export function badgeLabel(id: string): string {
  return SELLER_BADGES.find((b) => b.id === id)?.label ?? id;
}

// ------------------------------------------------------------
// Profile badges (public seller profile + My Badges)
// Earned only from real marketplace data: completed sales,
// ratings, review tags, activity, KYC. As a seller sells more,
// more badges unlock — nothing is granted by hand except the
// manual badge ids an admin can set on a profile.
// Order matches the reference profile: Top seller, Seller of
// the month, deals badges, Reliable seller, Since, Active
// seller, Fast service, then review-tag badges.
// ------------------------------------------------------------

/** Tags a buyer can pick when leaving a review. */
export const REVIEW_TAGS = [
  "Exactly as described",
  "Smooth process",
  "Helpful",
  "Professional",
  "Fast service",
  "Fast replies",
  "Quick deal",
  "Easy communication",
  "Kept their word",
  "Good price",
] as const;

/** Public per-seller sales counts (from the seller_badge_stats RPC). */
export interface SellerSalesStats {
  completedDeals: number;
  completedThisMonth: number;
}

export interface ProfileBadgeContext {
  /** Tag -> count, from published reviews about this user. */
  reviewTags: Record<string, number>;
  /** Number of the user's listings currently live. */
  liveListings: number;
  /** Completed sales as seller (channels + services). */
  completedDeals: number;
  /** Completed sales as seller in the current calendar month. */
  completedThisMonth: number;
  /** True when this seller leads the marketplace in completed sales. */
  isTopSeller: boolean;
  /** True when this seller leads the current month in completed sales. */
  isSellerOfMonth: boolean;
  /** Average rating from published reviews (0 = none). */
  rating: number;
  /** Published review count. */
  reviewCount: number;
}

export interface ProfileBadgeState {
  id: string;
  label: string;
  unlocked: boolean;
  hint: string;
}

/** Completed sales recorded on the public profile itself. */
export function profileSales(user: User): number {
  return Math.max(0, (user.channelsSold ?? 0) + (user.servicesSold ?? 0));
}

const tagBadge = (id: string, label: string, tag: string, needed = 2) => ({
  id,
  label,
  hint: `Earn the "${tag}" tag in ${needed} reviews.`,
  test: (_u: User, ctx: ProfileBadgeContext) => (ctx.reviewTags[tag] ?? 0) >= needed,
});

const dealsBadge = (n: number) => ({
  id: `deals_${n}`,
  label: `${n}+ deals`,
  hint: `Complete ${n} sales.`,
  test: (_u: User, ctx: ProfileBadgeContext) => ctx.completedDeals >= n,
});

const PROFILE_BADGE_DEFS: {
  id: string;
  label: string;
  hint: string;
  test: (u: User, ctx: ProfileBadgeContext) => boolean;
}[] = [
  {
    id: "top_seller",
    label: "Top seller",
    hint: "Be the marketplace's leading seller with at least 10 completed sales.",
    test: (u, ctx) => u.badges.includes("top_seller") || ctx.isTopSeller,
  },
  {
    id: "seller_of_month",
    label: "Seller of the month",
    hint: "Complete the most sales this month (at least 3).",
    test: (u, ctx) => u.badges.includes("seller_of_month") || ctx.isSellerOfMonth,
  },
  dealsBadge(10),
  dealsBadge(50),
  dealsBadge(100),
  dealsBadge(200),
  {
    id: "reliable_seller",
    label: "Reliable seller",
    hint: "Hold a 4.8+ average rating across at least 3 reviews.",
    test: (_u, ctx) => ctx.rating >= 4.8 && ctx.reviewCount >= 3,
  },
  // "Since <year>" is inserted here by profileBadgesFor.
  {
    id: "ambassador",
    label: "Ambassador",
    hint: "Join the Ambassador Program and bring your first referral.",
    test: (u) => u.badges.includes("ambassador"),
  },
  {
    id: "active_seller",
    label: "Active seller",
    hint: "Keep a live listing and stay active on the marketplace.",
    test: (u, ctx) =>
      u.online ||
      ctx.completedThisMonth > 0 ||
      (ctx.liveListings > 0 && Date.now() - new Date(u.lastActive).getTime() < 30 * 86_400_000),
  },
  tagBadge("fast_service", "Fast service", "Fast service"),
  tagBadge("exactly_as_described", "Exactly as described", "Exactly as described"),
  tagBadge("smooth_process", "Smooth process", "Smooth process"),
  tagBadge("helpful", "Helpful", "Helpful"),
  tagBadge("professional", "Professional", "Professional"),
  {
    id: "reliable_service",
    label: "Reliable service",
    hint: "Deliver 5+ services with 95%+ on-time delivery.",
    test: (u) => u.servicesSold >= 5 && u.onTimeDelivery >= 95,
  },
  {
    id: "fast_replies",
    label: "Fast replies",
    hint: "Reply to buyers within 4 hours on average.",
    test: (u, ctx) =>
      (ctx.reviewTags["Fast replies"] ?? 0) >= 2 ||
      (ctx.completedDeals > 0 && u.avgResponseHours > 0 && u.avgResponseHours <= 4),
  },
  tagBadge("quick_deal", "Quick deal", "Quick deal"),
  tagBadge("easy_communication", "Easy communication", "Easy communication"),
  tagBadge("kept_their_word", "Kept their word", "Kept their word"),
  tagBadge("good_price", "Good price", "Good price"),
  {
    id: "safe_deposit",
    label: "Safe Deposit",
    hint: "Complete identity verification (KYC).",
    test: (u) => u.kycStatus === "approved",
  },
];

/**
 * Build the badge context for a seller from whatever real data is
 * visible: public profile aggregates, published reviews, live
 * listings, any deals the viewer may see, and the public
 * seller_badge_stats counts when fetched. Top seller / Seller of
 * the month compare every seller's completed sales.
 */
export function sellerBadgeContext(
  db: { users: User[]; deals: Deal[]; reviews: Review[]; listings: Listing[] },
  seller: User,
  stats?: Map<string, SellerSalesStats>
): ProfileBadgeContext {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const visibleCompleted = new Map<string, number>();
  const visibleThisMonth = new Map<string, number>();
  for (const d of db.deals) {
    if (d.status !== "completed") continue;
    visibleCompleted.set(d.sellerId, (visibleCompleted.get(d.sellerId) ?? 0) + 1);
    const at = d.completedAt ? new Date(d.completedAt).getTime() : NaN;
    if (Number.isFinite(at) && at >= monthStart.getTime()) {
      visibleThisMonth.set(d.sellerId, (visibleThisMonth.get(d.sellerId) ?? 0) + 1);
    }
  }

  const completedFor = (u: User) =>
    Math.max(profileSales(u), visibleCompleted.get(u.id) ?? 0, stats?.get(u.id)?.completedDeals ?? 0);
  const thisMonthFor = (u: User) =>
    Math.max(visibleThisMonth.get(u.id) ?? 0, stats?.get(u.id)?.completedThisMonth ?? 0);

  const completedDeals = completedFor(seller);
  const completedThisMonth = thisMonthFor(seller);

  let topCount = 0;
  let monthTopCount = 0;
  for (const u of db.users) {
    topCount = Math.max(topCount, completedFor(u));
    monthTopCount = Math.max(monthTopCount, thisMonthFor(u));
  }
  // Sellers known only through the stats RPC still count for the lead.
  if (stats) {
    for (const s of stats.values()) {
      topCount = Math.max(topCount, s.completedDeals);
      monthTopCount = Math.max(monthTopCount, s.completedThisMonth);
    }
  }

  const reviewTags: Record<string, number> = {};
  let ratingSum = 0;
  let reviewCount = 0;
  for (const r of db.reviews) {
    if (r.targetType !== "seller" || r.targetId !== seller.id || r.status !== "published") continue;
    reviewCount += 1;
    ratingSum += r.rating;
    for (const tag of r.tags ?? []) reviewTags[tag] = (reviewTags[tag] ?? 0) + 1;
  }

  return {
    reviewTags,
    liveListings: db.listings.filter((l) => l.sellerId === seller.id && l.status === "live").length,
    completedDeals,
    completedThisMonth,
    isTopSeller: completedDeals >= 10 && completedDeals >= topCount,
    isSellerOfMonth: completedThisMonth >= 3 && completedThisMonth >= monthTopCount,
    rating: reviewCount > 0 ? Math.round((ratingSum / reviewCount) * 10) / 10 : seller.rating,
    reviewCount: reviewCount > 0 ? reviewCount : seller.reviewCount,
  };
}

/** Badge chips in reference order, "Since <year>" after Reliable seller. */
export function profileBadgesFor(user: User, ctx: ProfileBadgeContext): ProfileBadgeState[] {
  const year = new Date(user.memberSince).getUTCFullYear();
  const out: ProfileBadgeState[] = [];
  for (const d of PROFILE_BADGE_DEFS) {
    out.push({ id: d.id, label: d.label, unlocked: d.test(user, ctx), hint: d.hint });
    if (d.id === "reliable_seller" && Number.isFinite(year) && year > 2000) {
      out.push({ id: "since", label: `Since ${year}`, unlocked: true, hint: `Member since ${year}.` });
    }
  }
  return out;
}

// ------------------------------------------------------------
// Generated artwork (CSS/SVG placeholders)
// ------------------------------------------------------------
export const ARTWORK_GRADIENTS: [string, string][] = [
  ["#2952FF", "#135DFB"],
  ["#0B1323", "#2952FF"],
  ["#7C3AED", "#2952FF"],
  ["#0EA5E9", "#2952FF"],
  ["#059669", "#0EA5E9"],
  ["#F59E0B", "#EF4444"],
  ["#EC4899", "#7C3AED"],
  ["#111827", "#374151"],
  ["#0891B2", "#059669"],
  ["#DC2626", "#F59E0B"],
  ["#4F46E5", "#0EA5E9"],
  ["#16A34A", "#84CC16"],
];

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

/** Deterministic gradient pair for a seed string. */
export function artworkForSeed(seed: string): { from: string; to: string } {
  const [from, to] = ARTWORK_GRADIENTS[hashSeed(seed) % ARTWORK_GRADIENTS.length];
  return { from, to };
}

/** Deterministic 0..1 pseudo-random from a seed + salt (stable across renders). */
export function seededUnit(seed: string, salt = ""): number {
  return (hashSeed(seed + "|" + salt) % 1000) / 1000;
}

/**
 * Extended listing fields derived from the core numbers.
 * Used by the seed, by createListing defaults and by state migration,
 * so every listing always carries the full analytics set.
 */
export function defaultListingExtras(input: {
  seedKey: string;
  monthlyViews: number;
  monthlyRevenue: number;
  monetized: boolean;
  createdAt: string;
}): Pick<
  Listing,
  | "totalViews"
  | "views48h"
  | "views28d"
  | "views12m"
  | "watchTime90d"
  | "watchTime12m"
  | "rpm"
  | "revenueLastYear"
  | "creationDate"
  | "creationYear"
  | "lastUpload"
  | "contentType"
  | "audienceAgeFrom"
  | "audienceAgeTo"
  | "advancedFeatures"
  | "strikes"
  | "verified"
  | "instant"
  | "channelUrl"
  | "recommendedUntil"
  | "pinnedUntil"
  | "goodPriceUntil"
  | "autoUpdateUntil"
  | "performanceScore"
  | "bumpedAt"
  | "screenshotSeeds"
  | "artworkSeed"
  | "artworkFrom"
  | "artworkTo"
> {
  const { seedKey, monthlyViews, monthlyRevenue, monetized, createdAt } = input;
  const u = (salt: string) => seededUnit(seedKey, salt);
  const views28d = Math.round(monthlyViews * (0.88 + u("v28") * 0.16));
  const views12m = Math.round(monthlyViews * (10.4 + u("v12") * 1.6));
  const avgMinutes = 3 + u("watch") * 5; // average view duration, minutes
  const created = new Date(createdAt);
  const creationYear = 2019 + Math.floor(u("year") * 5); // 2019–2023
  const creationDate = new Date(Date.UTC(creationYear, Math.floor(u("month") * 12), 1 + Math.floor(u("day") * 27)));
  const lastUpload = new Date(created.getTime() - Math.floor(u("upload") * 9) * 86_400_000);
  const art = artworkForSeed(seedKey);
  const contentTypes: ContentType[] = ["Mixed", "Long", "Shorts"];
  return {
    totalViews: Math.round(views12m * (1.6 + u("total") * 1.4)),
    views48h: Math.round(monthlyViews / 15 * (0.8 + u("v48") * 0.5)),
    views28d,
    views12m,
    watchTime90d: Math.round((views28d * 3 * avgMinutes) / 60),
    watchTime12m: Math.round((views12m * avgMinutes) / 60),
    rpm: monthlyViews > 0 && monthlyRevenue > 0 ? Math.round((monthlyRevenue / monthlyViews) * 1000 * 100) / 100 : 0,
    revenueLastYear: Math.round(monthlyRevenue * (10.6 + u("rev") * 1.2)),
    creationDate: creationDate.toISOString().slice(0, 10),
    creationYear,
    lastUpload: lastUpload.toISOString().slice(0, 10),
    contentType: contentTypes[Math.floor(u("ct") * 3)],
    audienceAgeFrom: [13, 18, 25][Math.floor(u("agef") * 3)],
    audienceAgeTo: [24, 34, 44, 54][Math.floor(u("aget") * 4)],
    advancedFeatures: (monetized ? (u("af") > 0.35 ? 3 : 2) : u("af") > 0.5 ? 1 : 0) as 0 | 1 | 2 | 3,
    strikes: 0,
    verified: false,
    instant: false,
    channelUrl: `https://www.youtube.com/@chaneelswap-listing-${seedKey}`,
    recommendedUntil: null,
    pinnedUntil: null,
    goodPriceUntil: null,
    autoUpdateUntil: null,
    performanceScore: null,
    bumpedAt: createdAt,
    screenshotSeeds: [1, 2, 3, 4, 5].map((i) => `${seedKey}-shot-${i}`),
    artworkSeed: seedKey,
    artworkFrom: art.from,
    artworkTo: art.to,
  };
}

// ------------------------------------------------------------
// Taxonomies (filters, forms)
// ------------------------------------------------------------
// Channel categories used in filters and the create-listing form (35).
export const niches = [
  "3rd person",
  "AI / content",
  "Animals",
  "Animation",
  "Anime",
  "ASMR",
  "Auto / Moto",
  "Beauty",
  "Books",
  "Business",
  "DIY / Arts",
  "Education",
  "Entertainment",
  "Fashion",
  "Finance",
  "Food",
  "Gaming",
  "Health",
  "History",
  "Home / DIY",
  "Interview",
  "Kids / Family",
  "Lifestyle",
  "Movies",
  "Music",
  "Nature",
  "Other",
  "Paranormal",
  "Politics",
  "Psychology",
  "Science",
  "Sport",
  "Tech / IT",
  "Travel",
];

export const languages = [
  "English",
  "Arabic",
  "Korean",
  "Russian",
  "Turkish",
  "Vietnamese",
  "Spanish",
  "Indonesian",
  "Japanese",
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "Portuguese",
].sort((a, b) => a.localeCompare(b, "en"));

export const countries = [
  "Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan",
  "Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Burundi",
  "Cambodia","Cameroon","Canada","Cape Verde","Central African Republic","Chad","Chile","China","Colombia","Comoros","Costa Rica","Croatia","Cuba","Cyprus","Czechia",
  "Democratic Republic of the Congo","Denmark","Djibouti","Dominica","Dominican Republic",
  "Ecuador","Egypt","El Salvador","Equatorial Guinea","Eritrea","Estonia","Eswatini","Ethiopia",
  "Fiji","Finland","France",
  "Gabon","Gambia","Georgia","Germany","Ghana","Greece","Grenada","Guatemala","Guinea","Guinea-Bissau","Guyana",
  "Haiti","Honduras","Hungary",
  "Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Ivory Coast",
  "Jamaica","Japan","Jordan",
  "Kazakhstan","Kenya","Kiribati","Kuwait","Kyrgyzstan",
  "Laos","Latvia","Lebanon","Lesotho","Liberia","Libya","Liechtenstein","Lithuania","Luxembourg",
  "Madagascar","Malawi","Malaysia","Maldives","Mali","Malta","Marshall Islands","Mauritania","Mauritius","Mexico","Micronesia","Moldova","Monaco","Mongolia","Montenegro","Morocco","Mozambique","Myanmar",
  "Namibia","Nauru","Nepal","Netherlands","New Zealand","Nicaragua","Niger","Nigeria","North Korea","North Macedonia","Norway",
  "Oman",
  "Pakistan","Palau","Palestine","Panama","Papua New Guinea","Paraguay","Peru","Philippines","Poland","Portugal","Qatar",
  "Republic of the Congo","Romania","Russia","Rwanda",
  "Saint Kitts and Nevis","Saint Lucia","Saint Vincent and the Grenadines","Samoa","San Marino","Saudi Arabia","Senegal","Serbia","Seychelles","Sierra Leone","Singapore","Slovakia","Slovenia","Solomon Islands","Somalia","South Africa","South Korea","South Sudan","Spain","Sri Lanka","Sudan","Suriname","Sweden","Switzerland","Syria",
  "Taiwan","Tajikistan","Tanzania","Thailand","Timor-Leste","Togo","Tonga","Trinidad and Tobago","Tunisia","Turkey","Turkmenistan","Tuvalu",
  "Uganda","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Uzbekistan",
  "Vanuatu","Vatican City","Venezuela","Vietnam",
  "Yemen",
  "Zambia","Zimbabwe",
].sort((a, b) => a.localeCompare(b, "en"));

export const contentTypes: ContentType[] = ["Shorts", "Long", "Mixed"];

// Blog taxonomies (admin blog editor + public blog filters)
export const BLOG_CATEGORIES = ["All", "Guides", "Pricing", "Safety", "Growth"];
export const BLOG_TOPICS = [
  "Buying",
  "Selling",
  "Escrow",
  "Pricing",
  "Monetization",
  "Safety",
  "Due Diligence",
  "Strategy",
  "Valuation",
];

// Service marketplace categories (filter chips + service creation form).
export const SERVICE_CATEGORIES = [
  "Appeals (Strikes)",
  "Editing (Videomaking)",
  "Google accounts",
  "Likes",
  "Other",
  "Play Buttons",
  "Subscribers",
  "Verifications",
  "Views",
  "Watch Hours",
];

export interface ServiceCategoryCard {
  category: string; // one of SERVICE_CATEGORIES
  title: string;
  description: string;
}

/** "Browse Services by Category" cards (services page). */
export const SERVICE_CATEGORY_CARDS: ServiceCategoryCard[] = [
  {
    category: "Appeals (Strikes)",
    title: "YouTube Appeals & Recovery Services — Get Your Channel Back",
    description:
      "Channel terminated, strike received, or monetization rejected? Verified specialists help with every kind of YouTube appeal — from community guideline strikes to YPP rejections and payment holds.",
  },
  {
    category: "Editing (Videomaking)",
    title: "YouTube Video Editing Services — Professional Editors on ChaneelSwap",
    description:
      "Hire verified video editors for YouTube content — intros, thumbnails, full edits, color grading and motion graphics. Every order is escrow-protected.",
  },
  {
    category: "Likes",
    title: "Buy YouTube Likes — Real & Instant from Verified Sellers",
    description:
      "Compare prices from trusted providers. Video likes, comment likes and community post likes — real engagement from active accounts, delivered through escrow.",
  },
  {
    category: "Subscribers",
    title: "Buy YouTube Subscribers — Grow Your Audience Safely",
    description:
      "Reach your next subscriber milestone with sellers who deliver real, retained subscribers — with clear delivery times and escrow protection on every order.",
  },
  {
    category: "Views",
    title: "Buy YouTube Views — Boost Reach on New Uploads",
    description:
      "Give new videos an early push. Compare view packages by speed, source and retention, and pay only when the delivery matches the listing.",
  },
  {
    category: "Watch Hours",
    title: "Buy YouTube Watch Hours — Reach Monetization Faster",
    description:
      "Working toward the 4,000 watch-hour threshold? Order watch-time packages from verified sellers and track progress before you release payment.",
  },
  {
    category: "Play Buttons",
    title: "YouTube Play Buttons — Creator Awards & Redeem Codes",
    description:
      "Silver and Gold Play Button awards and redeem codes from verified sellers. Authenticity is checked before escrow releases your payment.",
  },
  {
    category: "Verifications",
    title: "YouTube Verification Services — Channel & Account Help",
    description:
      "Help with phone verification, advanced features access and account verification steps, handled by experienced providers through escrow.",
  },
  {
    category: "Google accounts",
    title: "Google Accounts for Creators — Aged & Ready to Use",
    description:
      "Aged Google accounts suitable for YouTube work, transferred safely with full credential handover supervised by our escrow agents.",
  },
  {
    category: "Other",
    title: "More YouTube Services — Thumbnails, SEO, Management & More",
    description:
      "Thumbnails, channel SEO, script writing, voice overs, channel management and everything else creators hire for — all in one escrow-protected marketplace.",
  },
];

// ------------------------------------------------------------
// Formatting helpers
// ------------------------------------------------------------
export function formatUsd(n: number): string {
  return "$" + n.toLocaleString("en-US", { maximumFractionDigits: n % 1 === 0 ? 0 : 2 });
}

export function formatSubs(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

/** "2h", "1d 4h", "35m" style response-time label. */
export function formatResponseTime(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) return `${Math.round(hours)}h`;
  const d = Math.floor(hours / 24);
  const h = Math.round(hours % 24);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}
