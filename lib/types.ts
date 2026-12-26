// Shared data types for ChaneelSwap.

export type Role = "buyer" | "seller" | "admin";

export interface User {
  id: string;
  name: string;
  username: string; // public handle, e.g. used in /user/<username>
  email: string;
  password: string; // demo mode only; production uses Supabase Auth
  role: Role;
  country: string;
  kycStatus: "not_submitted" | "pending" | "approved" | "rejected";
  kyc?: KycSubmission;
  createdAt: string;
  // ---- Public seller profile / reputation ----
  avatarSeed: string; // deterministic seed for generated avatar art
  avatarUrl?: string;
  rating: number; // average stars, 0–5 (0 = no reviews yet)
  ratingScore: number; // weighted trust score, 0–100 (top-sellers ranking)
  reviewCount: number;
  badges: string[]; // badge ids, see SELLER_BADGES in lib/config.ts
  dealsClosed: number;
  channelsSold: number;
  servicesSold: number;
  memberSince: string; // ISO date
  avgResponseHours: number; // average first-response time in hours
  onTimeDelivery: number; // percent, 0–100
  lastActive: string; // ISO timestamp
  online: boolean;
  description: string; // public profile bio ("" = not set)
  // ---- Demo balance (USD) — promotions, due diligence, payouts ----
  balance: number;
}

export interface KycSubmission {
  fullName: string;
  idType: string; // e.g. CNIC, Passport
  idNumber: string;
  country: string;
  submittedAt: string;
  note?: string;
}

export type ListingStatus = "pending" | "live" | "rejected" | "sold" | "paused";

export type ContentType = "Shorts" | "Long" | "Mixed";

export interface Listing {
  id: string;
  sellerId: string;
  channelName: string;
  niche: string;
  language: string;
  country: string;
  subscribers: number;
  monthlyRevenue: number; // USD
  monthlyViews: number;
  monetized: boolean;
  price: number; // USD
  description: string;
  analyticsNote: string; // placeholder text for analytics screenshot
  featured: boolean;
  status: ListingStatus;
  createdAt: string;
  // ---- Extended analytics (channel detail / advanced filters) ----
  totalViews: number;
  views48h: number;
  views28d: number;
  views12m: number;
  watchTime90d: number; // hours
  watchTime12m: number; // hours
  rpm: number; // USD per 1,000 views
  revenueLastYear: number; // USD
  creationDate: string; // ISO date the channel was created
  creationYear: number;
  lastUpload: string; // ISO date of the most recent upload
  contentType: ContentType;
  audienceAgeFrom: number;
  audienceAgeTo: number;
  advancedFeatures: 0 | 1 | 2 | 3; // YouTube advanced features enabled (3/2/1/0)
  strikes: 0 | 1 | 2 | 3;
  // ---- Trust / sale flags ----
  verified: boolean; // due-diligence report completed
  instant: boolean; // pre-verified, instant transfer available
  channelUrl: string; // revealed to verified buyers
  // ---- Promotions / ordering ----
  recommendedUntil: string | null; // "Be in Top" window
  pinnedUntil: string | null; // MAX FIRE pin window
  goodPriceUntil: string | null; // Good Price badge window
  autoUpdateUntil: string | null; // Auto-Update window (daily bump)
  performanceScore: number | null; // 0–100, set by Performance Score Review
  bumpedAt: string; // last recency bump (ordering tie-breaker)
  // ---- Generated artwork (CSS/SVG placeholders, no external images) ----
  screenshotSeeds: string[]; // seeds for the 5 analytics screenshot tiles
  screenshotUrls?: string[]; // real screenshot/thumbnail image URLs (seller supplied); no graph artwork is ever generated
  artworkUrl?: string; // optional real artwork image URL (admin/seller supplied)
  artworkSeed: string;
  artworkFrom: string; // gradient start (hex)
  artworkTo: string; // gradient end (hex)
}

/** Fields a seller supplies when creating a listing; extended fields get defaults. */
export type ListingInput = Pick<
  Listing,
  | "channelName"
  | "niche"
  | "language"
  | "country"
  | "subscribers"
  | "monthlyRevenue"
  | "monthlyViews"
  | "monetized"
  | "price"
  | "description"
  | "analyticsNote"
> &
  Partial<
    Omit<
      Listing,
      | "id"
      | "sellerId"
      | "status"
      | "featured"
      | "createdAt"
      | "channelName"
      | "niche"
      | "language"
      | "country"
      | "subscribers"
      | "monthlyRevenue"
      | "monthlyViews"
      | "monetized"
      | "price"
      | "description"
      | "analyticsNote"
    >
  >;

// ------------------------------------------------------------------
// Services (creator services marketplace)
// ------------------------------------------------------------------
export type ServiceStatus = "pending" | "live" | "paused" | "rejected";

export interface Service {
  id: string;
  slug: string;
  category: string; // one of SERVICE_CATEGORIES in lib/config.ts
  title: string;
  excerpt: string;
  description: string;
  price: number; // USD
  sellerId: string;
  rating: number; // average stars, 0–5
  reviewCount: number;
  deals: number; // completed orders
  deliveryDays: number;
  artworkSeed: string;
  artworkFrom: string;
  artworkTo: string;
  status: ServiceStatus;
  createdAt: string;
}

export type ServiceInput = Pick<
  Service,
  "category" | "title" | "excerpt" | "description" | "price" | "deliveryDays"
> &
  Partial<Pick<Service, "artworkSeed" | "artworkFrom" | "artworkTo">>;

// ------------------------------------------------------------------
// Reviews
// ------------------------------------------------------------------
export type ReviewTargetType = "seller" | "service";
export type ReviewStatus = "published" | "pending" | "hidden";

export interface Review {
  id: string;
  targetType: ReviewTargetType;
  targetId: string; // seller user id, or service id
  authorId: string;
  authorName: string;
  rating: number; // 1–5
  title: string;
  text: string;
  tags: string[];
  status: ReviewStatus;
  sample: boolean; // true for seeded demo reviews (labelled in UI)
  dealId?: string;
  createdAt: string;
}

// ------------------------------------------------------------------
// Favourites & saved searches
// ------------------------------------------------------------------
export type FavouriteTargetType = "listing" | "service";

export interface Favourite {
  id: string;
  userId: string;
  targetType: FavouriteTargetType;
  targetId: string;
  at: string;
}

/** Filter shape shared with the marketplace filter UI. All fields optional. */
export interface SavedSearchFilters {
  search?: string;
  niche?: string;
  language?: string;
  country?: string;
  monetization?: "all" | "monetized" | "not";
  minPrice?: number;
  maxPrice?: number;
  minSubs?: number;
  maxSubs?: number;
  minRevenue?: number;
  maxRevenue?: number;
  minViews48h?: number;
  maxViews48h?: number;
  minViews28d?: number;
  maxViews28d?: number;
  minViews12m?: number;
  maxViews12m?: number;
  minWatch90d?: number;
  maxWatch90d?: number;
  minWatch12m?: number;
  maxWatch12m?: number;
  minRpm?: number;
  maxRpm?: number;
  minRevenueYear?: number;
  maxRevenueYear?: number;
  creationYearFrom?: number;
  creationYearTo?: number;
  lastUploadFrom?: string;
  lastUploadTo?: string;
  contentType?: ContentType | "all";
  audienceAgeFrom?: number;
  audienceAgeTo?: number;
  advancedFeatures?: 0 | 1 | 2 | 3 | "all";
  instantOnly?: boolean;
  verifiedOnly?: boolean;
  sort?: string;
}

export interface SavedSearch {
  id: string;
  userId: string;
  name: string;
  filters: SavedSearchFilters;
  createdAt: string;
}

// ------------------------------------------------------------------
// Promotions (seller-paid listing boosts)
// ------------------------------------------------------------------
export type PromotionType =
  | "recommended" // Be in Top — $20 / 7 days
  | "max_fire" // Pin above all — $100, incl. free score review + Good Price 5d
  | "good_price" // Good Price badge — $10 / 5 days
  | "performance_review" // Performance Score Review — $15 one-time
  | "auto_update"; // Auto-Update daily bump — $15 / 5 days

export interface Promotion {
  id: string;
  listingId: string;
  userId: string; // buyer of the promotion (usually the seller)
  type: PromotionType;
  price: number; // USD charged (0 when granted by admin)
  startsAt: string;
  endsAt: string | null; // null for one-time performance reviews
  grantedBy: "purchase" | "admin";
  createdAt: string;
}

// ------------------------------------------------------------------
// Due diligence (channel verification reports)
// ------------------------------------------------------------------
export type DueDiligenceStatus = "requested" | "in_progress" | "completed" | "rejected";
export type RiskLevel = "low" | "medium" | "high";

export interface DueDiligenceRequest {
  id: string;
  listingId: string;
  requesterId: string;
  price: number; // USD charged (0 when free)
  free: boolean; // free for monetized listings priced $500+
  status: DueDiligenceStatus;
  riskLevel?: RiskLevel;
  summary?: string;
  createdAt: string;
  completedAt?: string;
}

// ------------------------------------------------------------------
// Deals
// ------------------------------------------------------------------
// Deal lifecycle (Phase 1: manual escrow, admin advances each step)
export type DealStatus =
  | "pending_seller" // buyer clicked Buy, waiting for seller
  | "awaiting_payment" // seller accepted, buyer must pay into escrow
  | "payment_held" // admin confirmed payment received in escrow
  | "transfer_invite" // seller invited escrow agent as channel owner
  | "buyer_review" // buyer has manager access, reviewing channel
  | "transfer_waiting" // 7-day ownership waiting period
  | "buyer_confirmed" // buyer confirmed full ownership
  | "service_in_progress" // service deal: seller is working
  | "service_delivered" // service deal: delivered, buyer confirms (auto-complete 3 days)
  | "completed" // escrow released to seller
  | "cancelled"
  | "refunded";

export type DealType = "standard" | "instant" | "fee_only" | "service";

export type FeePayer = "buyer"; // buyer pays the fee on top of the price

export interface Deal {
  id: string;
  listingId: string; // "" for service deals
  serviceId?: string; // set for service deals
  buyerId: string;
  sellerId: string;
  price: number;
  fee: number; // total escrow fee (buyerFee + sellerFee)
  type: DealType;
  feeRate: number; // fee percent applied (amount tier)
  feePayer: FeePayer;
  buyerFee: number; // fee portion paid by the buyer
  sellerFee: number; // fee portion deducted from the seller's proceeds
  status: DealStatus;
  createdAt: string;
  completedAt?: string;
  payoutAt?: string; // scheduled seller payout date
  deliveredAt?: string; // service deals: when the seller delivered
  autoCompleteAt?: string; // service deals: delivered + 3 days
  history: { status: DealStatus; at: string; by: string }[];
}

export interface ChatMessage {
  id: string;
  dealId: string;
  senderId: string;
  text: string;
  at: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  link?: string;
}

// ------------------------------------------------------------------
// Site settings / fees
// ------------------------------------------------------------------
export interface SiteSettings {
  /** Amount-based fee tiers: 7% under $1k, 5% over $1k, 4% over $10k, 3.5% over $20k. */
  feeTiers: { over: number; percent: number }[];
  minFee: number; // USD
  announcement: string;
  supportEmail: string;
}

// ------------------------------------------------------------------
// Blog (admin-managed articles)
// ------------------------------------------------------------------
export interface BlogSection {
  heading: string;
  paragraphs: string[];
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  category: string;
  topics: string[];
  excerpt: string;
  author: string;
  date: string; // ISO date
  readMinutes: number;
  tldr: string;
  sections: BlogSection[];
  published: boolean;
}

export type BlogPostInput = Pick<
  BlogPost,
  "title" | "category" | "excerpt" | "author" | "tldr" | "sections" | "published"
> &
  Partial<Pick<BlogPost, "topics" | "date">>;

export interface DbState {
  version: number;
  users: User[];
  listings: Listing[];
  services: Service[];
  deals: Deal[];
  messages: ChatMessage[];
  notifications: AppNotification[];
  reviews: Review[];
  favourites: Favourite[];
  savedSearches: SavedSearch[];
  promotions: Promotion[];
  dueDiligenceRequests: DueDiligenceRequest[];
  blogPosts: BlogPost[];
  settings: SiteSettings;
  sessionUserId: string | null;
}
