"use client";

// App data store (synchronous API, optimistic local state).
// When Supabase is configured the store hydrates from the
// database on load and every action writes through to
// Supabase (lib/db/sync.ts), so data persists across browsers
// and users. DB write failures surface as error toasts and
// the view reloads from the server — never fake success.
// When Supabase env vars are absent the app runs on the
// localStorage demo store exactly as before.

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppNotification,
  BlogPost,
  BlogPostInput,
  Deal,
  DealStatus,
  DealType,
  DbState,
  DueDiligenceRequest,
  Favourite,
  FavouriteTargetType,
  Listing,
  ListingInput,
  Promotion,
  PromotionType,
  Review,
  ReviewStatus,
  ReviewTargetType,
  RiskLevel,
  Role,
  SavedSearch,
  SavedSearchFilters,
  Service,
  ServiceInput,
  ServiceStatus,
  SiteSettings,
  User,
} from "./types";
import { seedState } from "./seed";
import {
  applyDealCompletionRow,
  applyDealRefundRow,
  applyPromotionRow,
  decideDueDiligenceRow,
  decideKycRow,
  deleteBlogRow,
  deleteFavouriteRow,
  deleteListingRow,
  deleteSavedSearchRow,
  fetchRemoteState,
  grantBalanceRow,
  insertBlogRow,
  insertDeal,
  insertFavouriteRow,
  insertListing,
  insertReviewRow,
  insertSavedSearchRow,
  insertService,
  isSupabaseConfigured,
  markAllNotificationsReadRow,
  markNotificationReadRow,
  moderateReviewRow,
  notifyRows,
  requestDueDiligenceRow,
  sendChatMessageRow,
  submitKycRow,
  subscribeRemoteChanges,
  updateBlogRow,
  updateDealRow,
  updateListingRow,
  updateProfileRow,
  updateServiceStatusRow,
  updateSettingsRow,
} from "./db/sync";
import { signOut as supabaseSignOut } from "./auth";
import {
  PROMOTION_CATALOG,
  calculateFee,
  defaultFeeTiers,
  computePerformanceScore,
  defaultListingExtras,
  siteConfig,
} from "./config";

const STORAGE_KEY = "chaneelswap-db-v3";
const LEGACY_STORAGE_KEY = "chaneelswap-db-v2";
export const STATE_VERSION = 4;

/** True when the store is backed by Supabase (production). */
const CONFIGURED = isSupabaseConfigured();

function uid(prefix: string): string {
  // Production ids are UUIDs generated up-front so optimistic
  // rows keep the same id once inserted into Supabase.
  if (CONFIGURED && typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return prefix + "-" + Math.random().toString(36).slice(2, 9);
}

/** Empty state shown while Supabase hydration is in flight. */
function emptyState(): DbState {
  const seed = seedState();
  return { ...seed, users: [], sessionUserId: null };
}

function now(): string {
  return new Date().toISOString();
}

function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86_400_000).toISOString();
}

function extendUntil(current: string | null, days: number): string {
  const base = current && new Date(current).getTime() > Date.now() ? current : now();
  return addDays(base, days);
}

export const dealStatusLabels: Record<DealStatus, string> = {
  pending_seller: "Waiting for seller",
  awaiting_payment: "Waiting for payment",
  payment_held: "Payment held in escrow",
  transfer_invite: "Agent invited as owner",
  buyer_review: "Buyer reviewing channel",
  transfer_waiting: "7-day ownership waiting period",
  buyer_confirmed: "Buyer confirmed ownership",
  service_in_progress: "Seller is working on your order",
  service_delivered: "Delivered — awaiting your confirmation",
  completed: "Completed — escrow released",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const dealTypeLabels: Record<DealType, string> = {
  standard: "Standard deal",
  instant: "Instant Buy",
  fee_only: "Fee-only escrow",
  service: "Service order",
};

// Ordered happy-path steps of a standard deal, used for the progress timeline.
export const dealSteps: DealStatus[] = [
  "pending_seller",
  "awaiting_payment",
  "payment_held",
  "transfer_invite",
  "buyer_review",
  "transfer_waiting",
  "buyer_confirmed",
  "completed",
];

export const instantDealSteps: DealStatus[] = [
  "awaiting_payment",
  "payment_held",
  "buyer_confirmed",
  "completed",
];

export const serviceDealSteps: DealStatus[] = [
  "awaiting_payment",
  "payment_held",
  "service_in_progress",
  "service_delivered",
  "completed",
];

export function dealStepsFor(deal: Deal): DealStatus[] {
  if (deal.type === "service") return serviceDealSteps;
  if (deal.type === "instant") return instantDealSteps;
  return dealSteps;
}

/** Amount the buyer pays into escrow (fee-only deals escrow just the fee). */
export function dealEscrowAmount(deal: Deal): number {
  return deal.type === "fee_only" ? deal.fee : deal.price + deal.buyerFee;
}

export function dealSellerReceives(deal: Deal): number {
  return deal.price - deal.sellerFee;
}

/** Display name of what a deal is about (channel or service). */
export function dealSubjectName(db: DbState, deal: Deal): string {
  if (deal.type === "service") {
    return db.services.find((s) => s.id === deal.serviceId)?.title ?? "Service order";
  }
  return db.listings.find((l) => l.id === deal.listingId)?.channelName ?? "Channel deal";
}

// ------------------------------------------------------------------
// Support chat (pinned thread in Chats)
// ------------------------------------------------------------------
/** Sender id used for support-agent messages. */
export const SUPPORT_AGENT_ID = "support-agent";

/** Message-thread id of a user's support conversation (stored in ChatMessage.dealId). */
export function supportDealId(userId: string): string {
  return `support:${userId}`;
}

export function isSupportThread(dealId: string): boolean {
  return dealId.startsWith("support:");
}

// ------------------------------------------------------------------
// State migration (v1 -> v2). Existing demo users keep their data;
// new fields are backfilled from the seed (by id) or derived.
// ------------------------------------------------------------------
export function migrateState(raw: unknown): DbState {
  if (!raw || typeof raw !== "object") return seedState();
  const r = raw as Partial<DbState>;
  // v4 is the final clean handover state: all demo/testing content
  // (demo accounts, testing listings, local test data) must not carry
  // over, so start from the fresh seed.
  if ((r.version ?? 0) < 4) return seedState();
  const seed = seedState();
  const seedUsers = new Map(seed.users.map((u) => [u.id, u]));
  const seedListings = new Map(seed.listings.map((l) => [l.id, l]));

  const users: User[] = (Array.isArray(r.users) && r.users.length > 0 ? r.users : seed.users).map((u) => {
    const s = seedUsers.get(u.id);
    const base: User = s ?? {
      ...u,
      username: u.email.split("@")[0].replace(/[^a-z0-9]+/gi, "").toLowerCase(),
      avatarSeed: u.id,
      rating: 0,
      ratingScore: 0,
      reviewCount: 0,
      badges: [],
      dealsClosed: 0,
      channelsSold: 0,
      servicesSold: 0,
      memberSince: u.createdAt,
      avgResponseHours: 24,
      onTimeDelivery: 100,
      lastActive: u.createdAt,
      online: false,
      balance: 0,
    };
    return { ...base, ...u, badges: u.badges ?? base.badges, balance: u.balance ?? base.balance, description: u.description ?? "" };
  });

  const listings: Listing[] = (Array.isArray(r.listings) ? r.listings : seed.listings).map((l) => {
    const s = seedListings.get(l.id);
    const derived = defaultListingExtras({
      seedKey: l.id,
      monthlyViews: l.monthlyViews ?? 0,
      monthlyRevenue: l.monthlyRevenue ?? 0,
      monetized: l.monetized ?? false,
      createdAt: l.createdAt ?? now(),
    });
    const merged: Listing = { ...derived, ...(s ?? {}), ...l };
    if (!merged.creationYear && merged.creationDate)
      merged.creationYear = new Date(merged.creationDate).getUTCFullYear();
    if (!Array.isArray(merged.screenshotSeeds) || merged.screenshotSeeds.length === 0)
      merged.screenshotSeeds = derived.screenshotSeeds;
    if (!merged.bumpedAt) merged.bumpedAt = merged.createdAt;
    return merged;
  });

  const deals: Deal[] = (Array.isArray(r.deals) ? r.deals : seed.deals).map((d) => ({
    ...d,
    type: d.type ?? "standard",
    feeRate: typeof d.feeRate === "number" ? d.feeRate : 7,
    feePayer: "buyer",
    buyerFee: d.fee ?? 0,
    sellerFee: 0,
  }));

  const savedTiers = r.settings?.feeTiers;
  const settings: SiteSettings = {
    // Amount tiers; older saved single-band settings migrate to defaults.
    feeTiers:
      Array.isArray(savedTiers) && savedTiers.length >= 4 ? savedTiers : defaultFeeTiers,
    minFee: r.settings?.minFee ?? 10,
    announcement: r.settings?.announcement ?? "",
    supportEmail: r.settings?.supportEmail ?? seed.settings.supportEmail,
  };

  const pick = <T,>(v: T[] | undefined, fallback: T[]): T[] => (Array.isArray(v) ? v : fallback);

  return {
    version: STATE_VERSION,
    users,
    listings,
    services: pick(r.services, seed.services),
    deals,
    messages: pick(r.messages, seed.messages),
    notifications: pick(r.notifications, seed.notifications),
    reviews: pick(r.reviews, seed.reviews),
    favourites: pick(r.favourites, seed.favourites),
    savedSearches: pick(r.savedSearches, seed.savedSearches),
    promotions: pick(r.promotions, seed.promotions),
    dueDiligenceRequests: pick(r.dueDiligenceRequests, seed.dueDiligenceRequests),
    blogPosts: pick(r.blogPosts, seed.blogPosts),
    settings,
    sessionUserId:
      r.sessionUserId && users.some((u) => u.id === r.sessionUserId) ? r.sessionUserId : null,
  };
}

/**
 * Time-based effects, applied on load (and via runTimeEffects):
 * - service deals past their auto-complete time complete automatically
 * - Auto-Update listings get their daily bump
 */
export function applyTimeEffects(state: DbState): DbState {
  const at = now();
  let changed = false;
  const next: DbState = { ...state, deals: [...state.deals], listings: [...state.listings], users: [...state.users], services: [...state.services], notifications: [...state.notifications] };

  next.deals = next.deals.map((deal) => {
    if (
      deal.type === "service" &&
      deal.status === "service_delivered" &&
      deal.autoCompleteAt &&
      new Date(deal.autoCompleteAt).getTime() <= Date.now()
    ) {
      changed = true;
      const completed: Deal = {
        ...deal,
        status: "completed",
        completedAt: at,
        payoutAt: addDays(at, siteConfig.payoutDelayDays),
        history: [...deal.history, { status: "completed", at, by: "System (auto-complete)" }],
      };
      creditCompletion(next, completed);
      pushNotification(next, deal.sellerId, "Service order completed", "Your service order auto-completed after the 3-day confirmation window. Payment released.", `/deals/${deal.id}`);
      pushNotification(next, deal.buyerId, "Service order completed", "Your service order completed automatically. Thank you!", `/deals/${deal.id}`);
      return completed;
    }
    return deal;
  });

  next.listings = next.listings.map((l) => {
    if (
      l.autoUpdateUntil &&
      new Date(l.autoUpdateUntil).getTime() > Date.now() &&
      new Date(l.bumpedAt).getTime() < Date.now() - 86_400_000
    ) {
      changed = true;
      return { ...l, bumpedAt: at };
    }
    return l;
  });

  return changed ? next : state;
}

function pushNotification(state: DbState, userId: string, title: string, body: string, link?: string) {
  state.notifications = [
    { id: uid("n"), userId, title, body, at: now(), read: false, link },
    ...state.notifications,
  ];
}

/** Balance + stats effects of a completed deal (mutates the passed state copy). */
function creditCompletion(state: DbState, deal: Deal) {
  const receives = dealSellerReceives(deal);
  state.users = state.users.map((u) => {
    if (u.id === deal.sellerId)
      return {
        ...u,
        balance: Math.round((u.balance + receives) * 100) / 100,
        dealsClosed: u.dealsClosed + 1,
        channelsSold: deal.type === "service" ? u.channelsSold : u.channelsSold + 1,
        servicesSold: deal.type === "service" ? u.servicesSold + 1 : u.servicesSold,
      };
    if (u.id === deal.buyerId) return { ...u, dealsClosed: u.dealsClosed + 1 };
    return u;
  });
  if (deal.type === "service" && deal.serviceId) {
    state.services = state.services.map((s) => (s.id === deal.serviceId ? { ...s, deals: s.deals + 1 } : s));
  } else {
    state.listings = state.listings.map((l) =>
      l.id === deal.listingId ? { ...l, status: "sold" as const } : l
    );
  }
}

export interface CreateDealOptions {
  type?: Exclude<DealType, "service">;
  agreedPrice?: number; // fee-only deals: the off-platform agreed price
}

export interface PromotionResult {
  ok: boolean;
  error?: string;
}

interface StoreApi {
  db: DbState;
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => string | null;
  signup: (name: string, email: string, password: string, role: Role, country: string) => string | null;
  logout: () => void;
  /**
   * Phase 2 bridge: mirror the Supabase Auth user into the
   * store (or clear the session with null) so existing pages
   * keep reading useStore().user. No-op concept in demo mode —
   * AuthProvider only calls this when Supabase is configured.
   */
  syncExternalUser: (user: User | null) => void;
  /** Update the signed-in user's public profile fields. */
  updateProfile: (patch: { name?: string; description?: string; country?: string; avatarUrl?: string }) => void;
  /** Send a message in the pinned support thread (Chats). */
  sendSupportMessage: (text: string) => void;
  /** Admin: reply in a customer's support thread. */
  replySupportMessage: (threadId: string, text: string) => void;
  createListing: (data: ListingInput) => Listing | null;
  /** Admin: add a channel listing directly (goes live immediately). */
  adminCreateListing: (
    data: ListingInput,
    opts: {
      sellerId: string;
      status?: Listing["status"];
      featured?: boolean;
      recommended?: boolean;
      pinned?: boolean;
      goodPrice?: boolean;
    }
  ) => Listing;
  /** Admin (or owner): edit any listing fields. */
  updateListing: (id: string, patch: Partial<Listing>) => void;
  /** Admin: permanently remove a listing. */
  deleteListing: (id: string) => void;
  // Blog (admin-managed)
  createBlogPost: (data: BlogPostInput) => BlogPost;
  updateBlogPost: (id: string, patch: Partial<BlogPost>) => void;
  deleteBlogPost: (id: string) => void;
  setListingStatus: (id: string, status: Listing["status"]) => void;
  toggleFeatured: (id: string) => void;
  setListingVerified: (id: string, verified: boolean) => void;
  setListingInstant: (id: string, instant: boolean) => void;
  submitKyc: (data: { fullName: string; idType: string; idNumber: string; country: string }) => void;
  decideKyc: (userId: string, approve: boolean) => void;
  createDeal: (listingId: string, opts?: CreateDealOptions) => Deal | null;
  advanceDeal: (dealId: string, next: DealStatus) => void;
  sendMessage: (dealId: string, text: string) => void;
  // Services
  createService: (data: ServiceInput) => Service;
  setServiceStatus: (id: string, status: ServiceStatus) => void;
  orderService: (serviceId: string) => Deal | null;
  deliverService: (dealId: string) => void;
  confirmService: (dealId: string) => void;
  // Favourites & saved searches
  toggleFavourite: (targetType: FavouriteTargetType, targetId: string) => boolean | null;
  isFavourite: (targetType: FavouriteTargetType, targetId: string) => boolean;
  myFavourites: () => Favourite[];
  saveSearch: (name: string, filters: SavedSearchFilters) => SavedSearch | null;
  deleteSavedSearch: (id: string) => void;
  mySavedSearches: () => SavedSearch[];
  // Promotions & balance
  purchasePromotion: (listingId: string, type: PromotionType) => PromotionResult;
  grantPromotion: (listingId: string, type: PromotionType) => void;
  grantBalance: (userId: string, amount: number) => void;
  // Due diligence
  requestDueDiligence: (listingId: string) => PromotionResult & { request?: DueDiligenceRequest };
  decideDueDiligence: (
    id: string,
    decision: "in_progress" | "completed" | "rejected",
    opts?: { riskLevel?: RiskLevel; summary?: string }
  ) => void;
  // Reviews
  addReview: (input: {
    targetType: ReviewTargetType;
    targetId: string;
    rating: number;
    title: string;
    text: string;
    tags?: string[];
    dealId?: string;
  }) => Review | null;
  moderateReview: (id: string, status: ReviewStatus) => void;
  reviewsFor: (targetType: ReviewTargetType, targetId: string) => Review[];
  // Misc
  markAllRead: () => void;
  markRead: (id: string) => void;
  updateSettings: (s: SiteSettings) => void;
  runTimeEffects: () => void;
  userById: (id: string) => User | undefined;
  listingById: (id: string) => Listing | undefined;
  serviceById: (id: string) => Service | undefined;
}

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DbState>(() => (CONFIGURED ? emptyState() : seedState()));
  const [ready, setReady] = useState(false);
  // Serializes Supabase writes so dependent actions (create deal
  // -> send message) land in order.
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const hydratedUserRef = useRef<string | null | undefined>(undefined);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReloadRef = useRef(0);
  // Notifications created by actions (inside setDb updaters) are
  // captured here and written to Supabase by persist().
  const pendingNotifsRef = useRef<AppNotification[]>([]);
  const sentNotifIdsRef = useRef<Set<string>>(new Set());

  function toastError(message: string) {
    console.error("[chaneelswap]", message);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("chaneelswap:toast", { detail: { message, type: "error" } })
      );
    }
  }

  /** Reload the whole store from Supabase (production only). */
  async function reloadRemote(): Promise<void> {
    if (!CONFIGURED) return;
    lastReloadRef.current = Date.now();
    try {
      const remote = await fetchRemoteState();
      hydratedUserRef.current = remote.userId;
      const effected = applyTimeEffects(remote.db);
      setDb(effected);
      if (remote.errors.length > 0) {
        toastError(`Some data could not be loaded from the server: ${remote.errors.join("; ")}`);
      }
      // Persist time-based effects (service auto-complete,
      // Auto-Update bumps on own listings) that hydration applied.
      const me = remote.db.users.find((u) => u.id === remote.userId);
      for (const deal of effected.deals) {
        const before = remote.db.deals.find((d) => d.id === deal.id);
        if (before && before.status !== deal.status && deal.status === "completed") {
          const notifs = effected.notifications.filter(
            (n) => !remote.db.notifications.some((x) => x.id === n.id)
          );
          persist("auto-completing the service order", async () => {
            await updateDealRow(deal);
            await applyDealCompletionRow(deal.id);
            await notifyRows(notifs);
          }, true);
        }
      }
      for (const listing of effected.listings) {
        const before = remote.db.listings.find((l) => l.id === listing.id);
        if (
          before &&
          before.bumpedAt !== listing.bumpedAt &&
          me &&
          (listing.sellerId === me.id || me.role === "admin")
        ) {
          persist("bumping your listing", () =>
            updateListingRow(listing.id, { bumpedAt: listing.bumpedAt })
          );
        }
      }
    } catch (e) {
      toastError(
        `Could not load data from the server: ${e instanceof Error ? e.message : String(e)}`
      );
    } finally {
      setReady(true);
    }
  }

  /** Debounced reload that waits for queued writes to land first. */
  function scheduleReload(delayMs = 600) {
    if (!CONFIGURED) return;
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      void queueRef.current.then(() => reloadRemote());
    }, delayMs);
  }

  /**
   * Write-through to Supabase. Failures are never swallowed:
   * an error toast is shown and the view reloads from the
   * server so optimistic state cannot fake success.
   */
  function persist(label: string, fn: () => Promise<unknown>, reloadAfter = false) {
    if (!CONFIGURED) return;
    queueRef.current = queueRef.current
      .then(async () => {
        await fn();
        // Let React flush the state updater so notifications it
        // created are captured, then write them through.
        await new Promise((r) => setTimeout(r, 0));
        const pending = pendingNotifsRef.current.filter(
          (n) => !sentNotifIdsRef.current.has(n.id)
        );
        pendingNotifsRef.current = [];
        for (const n of pending) sentNotifIdsRef.current.add(n.id);
        await notifyRows(pending);
      })
      .then(() => {
        if (reloadAfter) scheduleReload(300);
      })
      .catch(async (e) => {
        toastError(
          `Could not save ${label} to the server: ${e instanceof Error ? e.message : String(e)}. Your view has been refreshed from the server.`
        );
        await reloadRemote();
      });
  }

  useEffect(() => {
    if (CONFIGURED) {
      void reloadRemote();
      const unsubscribe = subscribeRemoteChanges(() => scheduleReload(800));
      const onFocus = () => {
        if (Date.now() - lastReloadRef.current > 20_000) scheduleReload(200);
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onFocus);
      return () => {
        unsubscribe();
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onFocus);
      };
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) setDb(applyTimeEffects(migrateState(JSON.parse(raw))));
    } catch {
      /* ignore */
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready && !CONFIGURED) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
      } catch {
        /* ignore */
      }
    }
  }, [db, ready]);

  const user = useMemo(
    () => db.users.find((u) => u.id === db.sessionUserId) ?? null,
    [db.users, db.sessionUserId]
  );

  function notify(state: DbState, userId: string, title: string, body: string, link?: string) {
    const notif: AppNotification = { id: uid("n"), userId, title, body, at: now(), read: false, link };
    state.notifications = [notif, ...state.notifications];
    if (CONFIGURED) pendingNotifsRef.current.push(notif);
  }

  function notifyAdmins(state: DbState, title: string, body: string, link?: string) {
    state.users.filter((u) => u.role === "admin").forEach((a) => notify(state, a.id, title, body, link));
  }

  /** Apply a promotion's effects to a listing (mutates the passed state copy). */
  function applyPromotion(state: DbState, listing: Listing, type: PromotionType, price: number, grantedBy: "purchase" | "admin", buyerId: string): { promo: Promotion; updated: Listing } {
    const info = PROMOTION_CATALOG[type];
    const startsAt = now();
    let endsAt: string | null = info.days > 0 ? addDays(startsAt, info.days) : null;
    const updated: Listing = { ...listing };
    switch (type) {
      case "recommended":
        updated.recommendedUntil = extendUntil(listing.recommendedUntil, info.days);
        endsAt = updated.recommendedUntil;
        break;
      case "max_fire":
        updated.pinnedUntil = extendUntil(listing.pinnedUntil, info.days);
        updated.goodPriceUntil = extendUntil(listing.goodPriceUntil, 5);
        updated.performanceScore = computePerformanceScore(updated);
        endsAt = updated.pinnedUntil;
        break;
      case "good_price":
        updated.goodPriceUntil = extendUntil(listing.goodPriceUntil, info.days);
        endsAt = updated.goodPriceUntil;
        break;
      case "performance_review":
        updated.performanceScore = computePerformanceScore(updated);
        break;
      case "auto_update":
        updated.autoUpdateUntil = extendUntil(listing.autoUpdateUntil, info.days);
        updated.bumpedAt = startsAt;
        endsAt = updated.autoUpdateUntil;
        break;
    }
    state.listings = state.listings.map((l) => (l.id === listing.id ? updated : l));
    const promo: Promotion = {
      id: uid("p"),
      listingId: listing.id,
      userId: buyerId,
      type,
      price,
      startsAt,
      endsAt,
      grantedBy,
      createdAt: startsAt,
    };
    state.promotions = [promo, ...state.promotions];
    notify(
      state,
      listing.sellerId,
      "Promotion active",
      `${info.label} is now active on ${listing.channelName}${endsAt ? ` until ${new Date(endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}.`,
      "/my-listings"
    );
    return { promo, updated };
  }

  /** Recompute stored rating aggregates after a review is added/removed. */
  function adjustAggregates(state: DbState, review: Review, direction: 1 | -1) {
    const apply = (rating: number, count: number) => {
      const nextCount = Math.max(0, count + direction);
      const nextRating =
        nextCount === 0 ? 0 : Math.round(((rating * count + direction * review.rating) / nextCount) * 10) / 10;
      return { rating: Math.max(0, Math.min(5, nextRating)), count: nextCount };
    };
    if (review.targetType === "seller") {
      state.users = state.users.map((u) => {
        if (u.id !== review.targetId) return u;
        const { rating, count } = apply(u.rating, u.reviewCount);
        return {
          ...u,
          rating,
          reviewCount: count,
          ratingScore: Math.max(0, Math.min(100, Math.round((rating / 5) * 80 + Math.min(20, u.dealsClosed * 0.5)))),
        };
      });
    } else {
      state.services = state.services.map((s) => {
        if (s.id !== review.targetId) return s;
        const { rating, count } = apply(s.rating, s.reviewCount);
        return { ...s, rating, reviewCount: count };
      });
    }
  }

  const api: StoreApi = {
    db,
    user,
    ready,

    login(email, password) {
      const found = db.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password
      );
      if (!found) return "Invalid email or password.";
      setDb((d) => ({ ...d, sessionUserId: found.id }));
      return null;
    },

    signup(name, email, password, role, country) {
      if (db.users.some((u) => u.email.toLowerCase() === email.trim().toLowerCase()))
        return "An account with this email already exists. Please sign in.";
      const id = uid("u");
      const baseUsername = name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "user";
      let username = baseUsername;
      let n = 2;
      while (db.users.some((u) => u.username === username)) username = `${baseUsername}${n++}`;
      const newUser: User = {
        id,
        name,
        username,
        email: email.trim(),
        password,
        role,
        country,
        kycStatus: "not_submitted",
        createdAt: now(),
        avatarSeed: id,
        rating: 0,
        ratingScore: 0,
        reviewCount: 0,
        badges: [],
        dealsClosed: 0,
        channelsSold: 0,
        servicesSold: 0,
        memberSince: now(),
        avgResponseHours: 24,
        onTimeDelivery: 100,
        lastActive: now(),
        online: true,
        description: "",
        balance: 0,
      };
      setDb((d) => ({ ...d, users: [...d.users, newUser], sessionUserId: newUser.id }));
      return null;
    },

    logout() {
      setDb((d) => ({ ...d, sessionUserId: null }));
      // No-op in demo mode; ends the real session in production.
      void supabaseSignOut();
    },

    syncExternalUser(external) {
      if (CONFIGURED && (external?.id ?? null) !== hydratedUserRef.current) {
        // Signed in/out or switched account: reload private slices.
        scheduleReload(100);
      }
      setDb((d) => {
        if (!external) {
          if (d.sessionUserId === null) return d;
          // Drop the previous user's private slices immediately.
          return CONFIGURED
            ? {
                ...d,
                sessionUserId: null,
                deals: [],
                messages: [],
                notifications: [],
                favourites: [],
                savedSearches: [],
                promotions: [],
                dueDiligenceRequests: [],
              }
            : { ...d, sessionUserId: null };
        }
        const exists = d.users.some((u) => u.id === external.id);
        return {
          ...d,
          users: exists
            ? d.users.map((u) => (u.id === external.id ? { ...u, ...external } : u))
            : [...d.users, external],
          sessionUserId: external.id,
        };
      });
    },

    updateProfile(patch) {
      if (!user) return;
      setDb((d) => ({
        ...d,
        users: d.users.map((u) =>
          u.id === user.id
            ? {
                ...u,
                name: patch.name?.trim() ? patch.name.trim() : u.name,
                description: patch.description !== undefined ? patch.description : u.description,
                country: patch.country ?? u.country,
                avatarUrl: patch.avatarUrl ?? u.avatarUrl,
              }
            : u
        ),
      }));
      persist("your profile", () =>
        updateProfileRow(user.id, {
          name: patch.name?.trim() ? patch.name.trim() : undefined,
          description: patch.description,
          country: patch.country,
          avatarUrl: patch.avatarUrl,
        })
      );
    },

    sendSupportMessage(text) {
      if (!user || !text.trim()) return;
      const threadId = supportDealId(user.id);
      const message = {
        id: uid("m"),
        dealId: threadId,
        senderId: user.id,
        text: text.trim(),
        at: now(),
      };
      setDb((d) => {
        const next = { ...d, messages: [...d.messages], notifications: [...d.notifications] };
        next.messages.push(message);
        notifyAdmins(next, "New support message", `${user.name} wrote to support.`, "/admin?tab=support");
        return next;
      });
      persist("your support message", () => sendChatMessageRow(message));
    },

    replySupportMessage(threadId, text) {
      if (!user?.role || user.role !== "admin" || !threadId.startsWith("support:") || !text.trim()) return;
      const message = {
        id: uid("m"),
        dealId: threadId,
        senderId: SUPPORT_AGENT_ID,
        text: text.trim(),
        at: now(),
      };
      setDb((d) => {
        const next = { ...d, messages: [...d.messages], notifications: [...d.notifications] };
        next.messages.push(message);
        const customerId = threadId.slice("support:".length);
        notify(next, customerId, "Support replied", "The ChaneelSwap support team replied to your message.", `/chats/support`);
        return next;
      });
      persist("your support reply", () => sendChatMessageRow(message));
    },

    createListing(data) {
      if (!user) return null;
      const currentListings = db.listings.filter((listing) => listing.sellerId === user.id && ["pending","live","paused"].includes(listing.status));
      if (currentListings.length >= 10) return null;
      const id = uid("l");
      const createdAt = now();
      const extras = defaultListingExtras({
        seedKey: id,
        monthlyViews: data.monthlyViews,
        monthlyRevenue: data.monthlyRevenue,
        monetized: data.monetized,
        createdAt,
      });
      const listing: Listing = {
        ...extras,
        ...data,
        id,
        sellerId: user?.id ?? "unknown",
        status: "pending",
        featured: false,
        createdAt,
        bumpedAt: createdAt,
      };
      setDb((d) => {
        const next = { ...d, listings: [listing, ...d.listings] };
        notifyAdmins(next, "New listing to review", `${listing.channelName} was submitted for approval.`, "/admin");
        return next;
      });
      persist("your listing", () => insertListing(listing));
      return listing;
    },

    adminCreateListing(data, opts) {
      const id = uid("l");
      const createdAt = now();
      const extras = defaultListingExtras({
        seedKey: id,
        monthlyViews: data.monthlyViews,
        monthlyRevenue: data.monthlyRevenue,
        monetized: data.monetized,
        createdAt,
      });
      const listing: Listing = {
        ...extras,
        ...data,
        id,
        sellerId: opts.sellerId,
        status: opts.status ?? "live",
        featured: opts.featured ?? false,
        createdAt,
        bumpedAt: createdAt,
        recommendedUntil: opts.recommended ? addDays(createdAt, 7) : data.recommendedUntil ?? null,
        pinnedUntil: opts.pinned ? addDays(createdAt, 30) : data.pinnedUntil ?? null,
        goodPriceUntil: opts.goodPrice ? addDays(createdAt, 5) : data.goodPriceUntil ?? null,
      };
      setDb((d) => ({ ...d, listings: [listing, ...d.listings] }));
      persist("the listing", () => insertListing(listing));
      return listing;
    },

    updateListing(id, patch) {
      setDb((d) => ({
        ...d,
        listings: d.listings.map((l) => (l.id === id ? { ...l, ...patch, id: l.id } : l)),
      }));
      persist("the listing update", () => updateListingRow(id, patch));
    },

    deleteListing(id) {
      setDb((d) => ({
        ...d,
        listings: d.listings.filter((l) => l.id !== id),
        promotions: d.promotions.filter((p) => p.listingId !== id),
        dueDiligenceRequests: d.dueDiligenceRequests.filter((r) => r.listingId !== id),
        favourites: d.favourites.filter((f) => !(f.targetType === "listing" && f.targetId === id)),
      }));
      persist("deleting the listing", () => deleteListingRow(id));
    },

    createBlogPost(data) {
      const slugBase = data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "post";
      const words = data.sections.reduce((n, s) => n + s.paragraphs.join(" ").split(/\s+/).length, 0);
      const post: BlogPost = {
        id: uid("blog"),
        slug: `${slugBase}-${Math.random().toString(36).slice(2, 6)}`,
        topics: [],
        date: now().slice(0, 10),
        readMinutes: Math.max(1, Math.round(words / 200)),
        ...data,
      };
      setDb((d) => ({ ...d, blogPosts: [post, ...d.blogPosts] }));
      persist("the blog post", async () => {
        const slug = await insertBlogRow(post);
        if (slug !== post.slug) {
          setDb((d) => ({
            ...d,
            blogPosts: d.blogPosts.map((p) => (p.id === post.id ? { ...p, slug } : p)),
          }));
        }
      });
      return post;
    },

    updateBlogPost(id, patch) {
      setDb((d) => ({
        ...d,
        blogPosts: d.blogPosts.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p)),
      }));
      persist("the blog post update", () => updateBlogRow(id, patch));
    },

    deleteBlogPost(id) {
      setDb((d) => ({ ...d, blogPosts: d.blogPosts.filter((p) => p.id !== id) }));
      persist("deleting the blog post", () => deleteBlogRow(id));
    },

    setListingStatus(id, status) {
      setDb((d) => {
        const next = {
          ...d,
          listings: d.listings.map((l) => (l.id === id ? { ...l, status } : l)),
        };
        const listing = d.listings.find((l) => l.id === id);
        if (listing) {
          notify(
            next,
            listing.sellerId,
            status === "live" ? "Listing approved" : "Listing update",
            status === "live"
              ? `${listing.channelName} is now live on the marketplace.`
              : `${listing.channelName} status changed to ${status}.`,
            "/my-listings"
          );
        }
        return next;
      });
      persist("the listing status", () => updateListingRow(id, { status }));
    },

    toggleFeatured(id) {
      const listing = db.listings.find((l) => l.id === id);
      setDb((d) => ({
        ...d,
        listings: d.listings.map((l) => (l.id === id ? { ...l, featured: !l.featured } : l)),
      }));
      if (listing)
        persist("the featured flag", () => updateListingRow(id, { featured: !listing.featured }));
    },

    setListingVerified(id, verified) {
      setDb((d) => {
        const next = { ...d, listings: d.listings.map((l) => (l.id === id ? { ...l, verified } : l)) };
        const listing = d.listings.find((l) => l.id === id);
        if (listing)
          notify(next, listing.sellerId, verified ? "Listing verified" : "Verification removed", `${listing.channelName} ${verified ? "now carries the Verified badge" : "no longer carries the Verified badge"}.`, "/my-listings");
        return next;
      });
      persist("the verified flag", () => updateListingRow(id, { verified }));
    },

    setListingInstant(id, instant) {
      setDb((d) => {
        const next = { ...d, listings: d.listings.map((l) => (l.id === id ? { ...l, instant } : l)) };
        const listing = d.listings.find((l) => l.id === id);
        if (listing)
          notify(next, listing.sellerId, "Instant Buy updated", `${listing.channelName} ${instant ? "is now available for Instant Buy" : "is no longer on Instant Buy"}.`, "/my-listings");
        return next;
      });
      persist("the Instant Buy flag", () => updateListingRow(id, { instant }));
    },

    submitKyc(data) {
      if (!user) return;
      setDb((d) => {
        const next = {
          ...d,
          users: d.users.map((u) =>
            u.id === user.id
              ? { ...u, kycStatus: "pending" as const, kyc: { ...data, submittedAt: now() } }
              : u
          ),
        };
        notifyAdmins(next, "KYC submitted", `${user.name} submitted identity documents for review.`, "/admin");
        return next;
      });
      persist("your KYC submission", () => submitKycRow(data));
    },

    decideKyc(userId, approve) {
      setDb((d) => {
        const next = {
          ...d,
          users: d.users.map((u) =>
            u.id === userId ? { ...u, kycStatus: approve ? ("approved" as const) : ("rejected" as const) } : u
          ),
        };
        notify(
          next,
          userId,
          approve ? "Identity verified" : "Verification rejected",
          approve
            ? "Your identity has been verified. You can now list channels for sale."
            : "Your verification was not approved. Please check your details and submit again.",
          "/kyc"
        );
        return next;
      });
      persist("the KYC decision", () => decideKycRow(userId, approve));
    },

    createDeal(listingId, opts = {}) {
      if (!user) return null;
      const listing = db.listings.find((l) => l.id === listingId);
      if (!listing || listing.sellerId === user.id || (listing.status !== "live" && user.role !== "admin")) return null;
      const openDeal = db.deals.find((d) => d.listingId === listingId && d.buyerId === user.id && !["completed", "cancelled", "refunded"].includes(d.status));
      if (openDeal) return openDeal;
      let type: DealType = opts.type ?? "standard";
      if (type === "instant" && !listing.instant) type = "standard";
      const price = type === "fee_only" ? Math.max(1, opts.agreedPrice ?? listing.price) : listing.price;
      const breakdown = calculateFee(price, {
        tiers: db.settings.feeTiers,
        minFee: db.settings.minFee,
      });
      const startStatus: DealStatus = type === "instant" ? "awaiting_payment" : "pending_seller";
      const deal: Deal = {
        id: uid("d"),
        listingId,
        buyerId: user.id,
        sellerId: listing.sellerId,
        price,
        fee: breakdown.fee,
        type,
        feeRate: breakdown.rate,
        feePayer: "buyer",
        buyerFee: breakdown.fee,
        sellerFee: 0,
        status: startStatus,
        createdAt: now(),
        history: [{ status: startStatus, at: now(), by: user.name }],
      };
      setDb((d) => {
        const next = { ...d, deals: [deal, ...d.deals] };
        notify(next, listing.sellerId, "New deal request", `${user.name} wants to buy ${listing.channelName}. Please accept or decline.`, `/deals/${deal.id}`);
        return next;
      });
      persist("the deal", () => insertDeal(deal), true);
      return deal;
    },

    advanceDeal(dealId, next) {
      const deal = db.deals.find((x) => x.id === dealId);
      if (!deal) return;
      const updated: Deal = {
        ...deal,
        status: next,
        history: [...deal.history, { status: next, at: now(), by: user?.name ?? "System" }],
      };
      if (next === "completed") {
        updated.completedAt = now();
        updated.payoutAt = addDays(now(), siteConfig.payoutDelayDays);
      }
      const hadPayment = deal.history.some((h) => h.status === "payment_held");
      setDb((d) => {
        const nextState: DbState = {
          ...d,
          users: [...d.users],
          listings: [...d.listings],
          services: [...d.services],
          notifications: [...d.notifications],
          deals: d.deals.map((x) => (x.id === dealId ? updated : x)),
        };
        const subject = dealSubjectName(d, deal);
        const label = dealStatusLabels[next];
        [deal.buyerId, deal.sellerId].forEach((uidTo) =>
          notify(nextState, uidTo, "Deal update", `${subject}: ${label}.`, `/deals/${dealId}`)
        );
        if (next === "completed") creditCompletion(nextState, updated);
        if (next === "refunded") {
          if (hadPayment) {
            const amount = dealEscrowAmount(deal);
            nextState.users = nextState.users.map((u) =>
              u.id === deal.buyerId ? { ...u, balance: Math.round((u.balance + amount) * 100) / 100 } : u
            );
          }
        }
        if ((next === "cancelled" || next === "refunded") && deal.listingId) {
          nextState.listings = nextState.listings.map((l) =>
            l.id === deal.listingId && l.status === "sold" ? { ...l, status: "live" as const } : l
          );
        }
        return nextState;
      });
      persist(
        "the deal update",
        async () => {
          await updateDealRow(updated);
          if (next === "completed") await applyDealCompletionRow(dealId);
          if (next === "refunded" && hadPayment)
            await applyDealRefundRow(dealId, dealEscrowAmount(deal));
          if ((next === "cancelled" || next === "refunded") && deal.listingId) {
            const listing = db.listings.find((l) => l.id === deal.listingId);
            if (listing?.status === "sold" && user?.role === "admin")
              await updateListingRow(deal.listingId, { status: "live" });
          }
        },
        next === "completed" || next === "refunded"
      );
    },

    sendMessage(dealId, text) {
      if (!user || !text.trim()) return;
      const message = { id: uid("m"), dealId, senderId: user.id, text: text.trim(), at: now() };
      setDb((d) => {
        const next: DbState = {
          ...d,
          messages: [...d.messages, message],
        };
        const deal = d.deals.find((x) => x.id === dealId);
        if (deal) {
          const other = deal.buyerId === user.id ? deal.sellerId : deal.buyerId;
          notify(next, other, "New deal message", `${user.name} sent a message in your deal chat.`, `/deals/${dealId}`);
        }
        return next;
      });
      persist("your message", () => sendChatMessageRow(message));
    },

    // ---------------- Services ----------------
    createService(data) {
      const id = uid("s");
      const service: Service = {
        ...data,
        id,
        slug: data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || id,
        sellerId: user?.id ?? "unknown",
        rating: 0,
        reviewCount: 0,
        deals: 0,
        artworkSeed: data.artworkSeed ?? id,
        artworkFrom: data.artworkFrom ?? "#2952FF",
        artworkTo: data.artworkTo ?? "#135DFB",
        status: "pending",
        createdAt: now(),
      };
      setDb((d) => {
        const next = { ...d, services: [service, ...d.services] };
        notifyAdmins(next, "New service to review", `"${service.title}" was submitted for approval.`, "/admin");
        return next;
      });
      persist("your service", async () => {
        const slug = await insertService(service);
        if (slug !== service.slug) {
          setDb((d) => ({
            ...d,
            services: d.services.map((x) => (x.id === service.id ? { ...x, slug } : x)),
          }));
        }
      });
      return service;
    },

    setServiceStatus(id, status) {
      setDb((d) => {
        const next = { ...d, services: d.services.map((s) => (s.id === id ? { ...s, status } : s)) };
        const service = d.services.find((s) => s.id === id);
        if (service && user?.role === "admin")
          notify(next, service.sellerId, "Service update", `"${service.title}" status changed to ${status}.`, "/profile");
        return next;
      });
      persist("the service status", () => updateServiceStatusRow(id, status));
    },

    orderService(serviceId) {
      if (!user) return null;
      const service = db.services.find((s) => s.id === serviceId);
      if (!service || service.status !== "live" || service.sellerId === user.id) return null;
      const breakdown = calculateFee(service.price, {
        tiers: db.settings.feeTiers,
        minFee: db.settings.minFee,
      });
      const deal: Deal = {
        id: uid("d"),
        listingId: "",
        serviceId,
        buyerId: user.id,
        sellerId: service.sellerId,
        price: service.price,
        fee: breakdown.fee,
        type: "service",
        feeRate: breakdown.rate,
        feePayer: "buyer",
        buyerFee: breakdown.buyerFee,
        sellerFee: breakdown.sellerFee,
        status: "awaiting_payment",
        createdAt: now(),
        history: [{ status: "awaiting_payment", at: now(), by: user.name }],
      };
      setDb((d) => {
        const next = { ...d, deals: [deal, ...d.deals] };
        notify(next, service.sellerId, "New service order", `${user.name} ordered "${service.title}". Payment is being arranged into escrow.`, `/deals/${deal.id}`);
        return next;
      });
      persist("the service order", () => insertDeal(deal), true);
      return deal;
    },

    deliverService(dealId) {
      const deal = db.deals.find((x) => x.id === dealId);
      if (!deal || deal.type !== "service") return;
      if (deal.status !== "payment_held" && deal.status !== "service_in_progress") return;
      const at = now();
      const history = [...deal.history];
      if (deal.status === "payment_held")
        history.push({ status: "service_in_progress" as DealStatus, at, by: user?.name ?? "Seller" });
      history.push({ status: "service_delivered" as DealStatus, at, by: user?.name ?? "Seller" });
      const updated: Deal = {
        ...deal,
        status: "service_delivered",
        deliveredAt: at,
        autoCompleteAt: addDays(at, siteConfig.serviceAutoCompleteDays),
        history,
      };
      setDb((d) => {
        const next: DbState = { ...d, deals: d.deals.map((x) => (x.id === dealId ? updated : x)) };
        notify(next, deal.buyerId, "Service delivered", "Your order was delivered in the deal chat. Confirm receipt, or it completes automatically in 3 days.", `/deals/${dealId}`);
        return next;
      });
      persist("the delivery", () => updateDealRow(updated));
    },

    confirmService(dealId) {
      const deal = db.deals.find((x) => x.id === dealId);
      if (!deal || deal.status !== "service_delivered") return;
      api.advanceDeal(dealId, "completed");
    },

    // ---------------- Favourites & saved searches ----------------
    toggleFavourite(targetType, targetId) {
      if (!user) return null;
      const exists = db.favourites.some(
        (f) => f.userId === user.id && f.targetType === targetType && f.targetId === targetId
      );
      const favourite: Favourite = { id: uid("f"), userId: user.id, targetType, targetId, at: now() };
      setDb((d) => ({
        ...d,
        favourites: exists
          ? d.favourites.filter((f) => !(f.userId === user.id && f.targetType === targetType && f.targetId === targetId))
          : [favourite, ...d.favourites],
      }));
      persist("your favourites", () =>
        exists
          ? deleteFavouriteRow({ userId: user.id, targetType, targetId })
          : insertFavouriteRow(favourite)
      );
      return !exists;
    },

    isFavourite(targetType, targetId) {
      if (!user) return false;
      return db.favourites.some((f) => f.userId === user.id && f.targetType === targetType && f.targetId === targetId);
    },

    myFavourites() {
      if (!user) return [];
      return db.favourites.filter((f) => f.userId === user.id);
    },

    saveSearch(name, filters) {
      if (!user) return null;
      const search: SavedSearch = {
        id: uid("ss"),
        userId: user.id,
        name: name.trim() || "Saved search",
        filters,
        createdAt: now(),
      };
      setDb((d) => ({ ...d, savedSearches: [search, ...d.savedSearches] }));
      persist("your saved search", () => insertSavedSearchRow(search));
      return search;
    },

    deleteSavedSearch(id) {
      if (!user) return;
      setDb((d) => ({ ...d, savedSearches: d.savedSearches.filter((s) => !(s.id === id && s.userId === user.id)) }));
      persist("deleting the saved search", () => deleteSavedSearchRow(id));
    },

    mySavedSearches() {
      if (!user) return [];
      return db.savedSearches.filter((s) => s.userId === user.id);
    },

    // ---------------- Promotions & balance ----------------
    purchasePromotion(listingId, type) {
      if (!user) return { ok: false, error: "Please sign in to buy a promotion." };
      const listing = db.listings.find((l) => l.id === listingId);
      if (!listing) return { ok: false, error: "Listing not found." };
      if (listing.sellerId !== user.id && user.role !== "admin")
        return { ok: false, error: "You can only promote your own listings." };
      const info = PROMOTION_CATALOG[type];
      if (user.balance < info.price)
        return { ok: false, error: `Not enough balance. ${info.label} costs $${info.price} and your balance is $${user.balance}.` };
      let applied: { promo: Promotion; updated: Listing } | null = null;
      setDb((d) => {
        const next: DbState = {
          ...d,
          users: d.users.map((u) => (u.id === user.id ? { ...u, balance: Math.round((u.balance - info.price) * 100) / 100 } : u)),
          listings: [...d.listings],
          promotions: [...d.promotions],
          notifications: [...d.notifications],
        };
        applied = applyPromotion(next, listing, type, info.price, "purchase", user.id);
        return next;
      });
      persist(
        "the promotion",
        async () => {
          // applyPromotion ran inside the state updater; wait a
          // tick for React to flush it before reading the result.
          await new Promise((r) => setTimeout(r, 0));
          if (!applied) throw new Error("promotion was not applied locally");
          const { promo, updated } = applied as { promo: Promotion; updated: Listing };
          await applyPromotionRow(promo, updated);
        },
        true
      );
      return { ok: true };
    },

    grantPromotion(listingId, type) {
      if (user?.role !== "admin") return;
      const listing = db.listings.find((l) => l.id === listingId);
      if (!listing) return;
      let applied: { promo: Promotion; updated: Listing } | null = null;
      setDb((d) => {
        const next: DbState = { ...d, listings: [...d.listings], promotions: [...d.promotions], notifications: [...d.notifications] };
        applied = applyPromotion(next, listing, type, 0, "admin", user.id);
        return next;
      });
      persist(
        "the promotion grant",
        async () => {
          await new Promise((r) => setTimeout(r, 0));
          if (!applied) throw new Error("promotion was not applied locally");
          const { promo, updated } = applied as { promo: Promotion; updated: Listing };
          await applyPromotionRow(promo, updated);
        },
        true
      );
    },

    grantBalance(userId, amount) {
      if (user?.role !== "admin" || !(amount > 0)) return;
      setDb((d) => {
        const next = {
          ...d,
          users: d.users.map((u) => (u.id === userId ? { ...u, balance: Math.round((u.balance + amount) * 100) / 100 } : u)),
        };
        notify(next, userId, "Balance added", `$${amount} was added to your ChaneelSwap balance by our team.`, "/profile");
        return next;
      });
      persist("the balance grant", () => grantBalanceRow(userId, amount), true);
    },


    // ---------------- Due diligence ----------------
    requestDueDiligence(listingId) {
      if (!user) return { ok: false, error: "Please sign in to request a due-diligence report." };
      const listing = db.listings.find((l) => l.id === listingId);
      if (!listing) return { ok: false, error: "Listing not found." };
      if (listing.verified) return { ok: false, error: "This listing is already Verified — its report is complete." };
      const active = db.dueDiligenceRequests.some(
        (r) => r.listingId === listingId && (r.status === "requested" || r.status === "in_progress")
      );
      if (active) return { ok: false, error: "A report for this listing is already in progress." };
      const free = listing.monetized && listing.price >= siteConfig.dueDiligenceFreeMinPrice;
      const price = free ? 0 : siteConfig.dueDiligencePrice;
      if (user.balance < price)
        return { ok: false, error: `Not enough balance. The report costs $${price} and your balance is $${user.balance}.` };
      const request: DueDiligenceRequest = {
        id: uid("dd"),
        listingId,
        requesterId: user.id,
        price,
        free,
        status: "requested",
        createdAt: now(),
      };
      setDb((d) => {
        const next: DbState = {
          ...d,
          users: d.users.map((u) => (u.id === user.id ? { ...u, balance: Math.round((u.balance - price) * 100) / 100 } : u)),
          dueDiligenceRequests: [request, ...d.dueDiligenceRequests],
          notifications: [...d.notifications],
        };
        notifyAdmins(next, "Due diligence requested", `A report was requested for ${listing.channelName}.`, "/admin");
        notify(next, listing.sellerId, "Due diligence requested", `A buyer requested a due-diligence report for ${listing.channelName}. Our team may ask for fresh analytics screenshots.`, "/my-listings");
        return next;
      });
      persist("the due-diligence request", () => requestDueDiligenceRow(request), true);
      return { ok: true, request };
    },

    decideDueDiligence(id, decision, opts = {}) {
      if (user?.role !== "admin") return;
      const request = db.dueDiligenceRequests.find((r) => r.id === id);
      setDb((d) => {
        const req = d.dueDiligenceRequests.find((r) => r.id === id);
        if (!req) return d;
        const listing = d.listings.find((l) => l.id === req.listingId);
        const next: DbState = {
          ...d,
          users: [...d.users],
          listings: [...d.listings],
          notifications: [...d.notifications],
          dueDiligenceRequests: d.dueDiligenceRequests.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: decision,
                  riskLevel: opts.riskLevel ?? r.riskLevel,
                  summary: opts.summary ?? r.summary,
                  completedAt: decision === "completed" ? now() : r.completedAt,
                }
              : r
          ),
        };
        if (decision === "completed" && listing) {
          next.listings = next.listings.map((l) => (l.id === listing.id ? { ...l, verified: true } : l));
          notify(next, req.requesterId, "Due-diligence report ready", `The report for ${listing.channelName} is complete — the listing is now Verified.`, `/channel/${listing.id}`);
          notify(next, listing.sellerId, "Listing verified", `${listing.channelName} passed due diligence and now carries the Verified badge.`, "/my-listings");
        }
        if (decision === "rejected") {
          if (req.price > 0)
            next.users = next.users.map((u) => (u.id === req.requesterId ? { ...u, balance: Math.round((u.balance + req.price) * 100) / 100 } : u));
          notify(next, req.requesterId, "Due-diligence request closed", `We could not complete the report for ${listing?.channelName ?? "that listing"}.${req.price > 0 ? " Your payment was refunded to your balance." : ""}`, "/profile");
        }
        if (decision === "in_progress")
          notify(next, req.requesterId, "Due diligence started", `Our team has started the report for ${listing?.channelName ?? "your requested listing"}.`, "/profile");
        return next;
      });
      if (request)
        persist(
          "the due-diligence decision",
          () => decideDueDiligenceRow(request, decision, opts),
          true
        );
    },

    // ---------------- Reviews ----------------
    addReview(input) {
      if (!user) return null;
      const review: Review = {
        id: uid("r"),
        targetType: input.targetType,
        targetId: input.targetId,
        authorId: user.id,
        authorName: user.name,
        rating: Math.max(1, Math.min(5, Math.round(input.rating))),
        title: input.title.trim(),
        text: input.text.trim(),
        tags: input.tags ?? [],
        status: "published",
        sample: false,
        dealId: input.dealId,
        createdAt: now(),
      };
      setDb((d) => {
        const next: DbState = {
          ...d,
          users: [...d.users],
          services: [...d.services],
          reviews: [review, ...d.reviews],
          notifications: [...d.notifications],
        };
        adjustAggregates(next, review, 1);
        if (review.targetType === "seller")
          notify(next, review.targetId, "New review", `${user.name} left you a ${review.rating}-star review.`, "/profile");
        return next;
      });
      persist("your review", () => insertReviewRow(review), true);
      return review;
    },

    moderateReview(id, status) {
      if (user?.role !== "admin") return;
      const existing = db.reviews.find((r) => r.id === id);
      setDb((d) => {
        const review = d.reviews.find((r) => r.id === id);
        if (!review || review.status === status) return d;
        const next: DbState = {
          ...d,
          users: [...d.users],
          services: [...d.services],
          reviews: d.reviews.map((r) => (r.id === id ? { ...r, status } : r)),
        };
        if (review.status === "published" && status !== "published") adjustAggregates(next, review, -1);
        if (review.status !== "published" && status === "published") adjustAggregates(next, review, 1);
        return next;
      });
      if (existing && existing.status !== status)
        persist("the review moderation", () => moderateReviewRow({ ...existing, status }), true);
    },

    reviewsFor(targetType, targetId) {
      return db.reviews.filter((r) => r.targetType === targetType && r.targetId === targetId && r.status === "published");
    },

    // ---------------- Misc ----------------
    markAllRead() {
      if (!user) return;
      setDb((d) => ({
        ...d,
        notifications: d.notifications.map((n) => (n.userId === user.id ? { ...n, read: true } : n)),
      }));
      persist("marking notifications read", () => markAllNotificationsReadRow(user.id));
    },

    markRead(id) {
      setDb((d) => ({
        ...d,
        notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
      persist("marking the notification read", () => markNotificationReadRow(id));
    },

    updateSettings(s) {
      setDb((d) => ({ ...d, settings: s }));
      persist("the site settings", () => updateSettingsRow(s));
    },


    runTimeEffects() {
      const effected = applyTimeEffects(db);
      setDb(effected);
      if (!CONFIGURED || effected === db) return;
      for (const deal of effected.deals) {
        const before = db.deals.find((d) => d.id === deal.id);
        if (before && before.status !== deal.status && deal.status === "completed") {
          const notifs = effected.notifications.filter(
            (n) => !db.notifications.some((x) => x.id === n.id)
          );
          persist(
            "auto-completing the service order",
            async () => {
              await updateDealRow(deal);
              await applyDealCompletionRow(deal.id);
              await notifyRows(notifs);
            },
            true
          );
        }
      }
    },

    userById(id) {
      return db.users.find((u) => u.id === id);
    },
    listingById(id) {
      return db.listings.find((l) => l.id === id);
    },
    serviceById(id) {
      return db.services.find((s) => s.id === id);
    },
  };

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
