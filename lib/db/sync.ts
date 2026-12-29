// Store <-> Supabase sync layer.
//
// lib/store.tsx keeps its synchronous API and optimistic local
// state (the UI is unchanged). When Supabase is configured:
//   * fetchRemoteState() hydrates the whole store from the DB
//     (public data for everyone; private slices for the signed
//     -in user; everything for admins), and
//   * the write helpers below persist each store action.
// New entities get client-generated UUIDs (see uid() in
// lib/store.tsx) so optimistic rows keep their id after the
// insert lands — no id reconciliation, URLs stay valid.
// Money moves go through the SECURITY DEFINER RPCs in
// supabase/schema.sql (apply_promotion, request_due_diligence,
// apply_deal_completion/refund, wallet_credit_admin).

import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultFeeTiers, defaultMinFee, siteConfig } from "../config";
import type {
  AppNotification,
  BlogPost,
  ChatMessage,
  DbState,
  Deal,
  DueDiligenceRequest,
  Favourite,
  Listing,
  Promotion,
  Review,
  SavedSearch,
  Service,
  SiteSettings,
  User,
} from "../types";
import { getBrowserClient, isSupabaseConfigured } from "./client";
import {
  blogPostFromRow,
  dealFromRow,
  listingFromRow,
  listingToRow,
  notificationFromRow,
  reviewFromRow,
  serviceFromRow,
  serviceToRow,
  settingsFromRow,
  userFromProfile,
  userFromPublicProfile,
} from "./mappers";
import type {
  BlogPostRow,
  ChatRow,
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

export { isSupabaseConfigured };

const LIMIT = 1000;

function client(): SupabaseClient {
  const db = getBrowserClient();
  if (!db) throw new Error("Supabase is not configured.");
  return db;
}

/** Turn a PostgREST error into a readable message. */
export function friendlyDbError(error: unknown): string {
  const e = error as { message?: string; code?: string } | null;
  const msg = e?.message ?? String(error);
  if (/insufficient_balance/i.test(msg)) return "insufficient balance in your wallet";
  if (e?.code === "42501" || /row-level security/i.test(msg))
    return "the database rejected this change (permission rules — e.g. KYC approval or admin rights required)";
  if (e?.code === "23503") return "a linked record no longer exists (or is still in use)";
  if (e?.code === "23505") return "a record with the same unique value already exists";
  return msg;
}

function check(error: { message: string; code?: string } | null): void {
  if (error) throw new Error(friendlyDbError(error));
}

export function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

// ------------------------------------------------------------------
// Hydration
// ------------------------------------------------------------------

interface KycRow {
  user_id: string;
  full_name: string;
  id_type: string;
  id_number: string;
  country: string;
  status: string;
  submitted_at: string;
  note: string | null;
}

export interface RemoteState {
  db: DbState;
  errors: string[];
  userId: string | null;
}

export async function fetchRemoteState(): Promise<RemoteState> {
  const db = client();
  const errors: string[] = [];
  const fail = (label: string) => (error: { message: string; code?: string } | null) => {
    if (error) errors.push(`${label}: ${friendlyDbError(error)}`);
    return !error;
  };

  const { data: sessionData } = await db.auth.getSession();
  const authUser = sessionData.session?.user ?? null;
  const userId = authUser?.id ?? null;

  // Public / RLS-visible slices.
  const [profilesRes, listingsRes, servicesRes, reviewsRes, blogRes, settingsRes] =
    await Promise.all([
      db.from("public_profiles").select("*").limit(LIMIT),
      db.from("listings").select("*").order("bumped_at", { ascending: false }).limit(LIMIT),
      db.from("services").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      db.from("reviews").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      db.from("blog_posts").select("*").order("date", { ascending: false }).limit(LIMIT),
      db.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    ]);
  fail("profiles")(profilesRes.error);
  fail("listings")(listingsRes.error);
  fail("services")(servicesRes.error);
  fail("reviews")(reviewsRes.error);
  fail("blog")(blogRes.error);
  fail("settings")(settingsRes.error);

  const usersById = new Map<string, User>();
  for (const row of (profilesRes.data ?? []) as PublicProfileRow[]) {
    usersById.set(row.id, userFromPublicProfile(row));
  }

  // Private slices for the signed-in user (admins see all rows
  // through RLS; notifications/favourites stay own-only here).
  let deals: Deal[] = [];
  let messages: ChatMessage[] = [];
  let notifications: AppNotification[] = [];
  let favourites: Favourite[] = [];
  let savedSearches: SavedSearch[] = [];
  let promotions: Promotion[] = [];
  let dueDiligenceRequests: DueDiligenceRequest[] = [];
  let isAdmin = false;

  if (userId) {
    const [ownProfileRes, ownWalletRes] = await Promise.all([
      db.from("profiles").select("*").eq("id", userId).maybeSingle(),
      db.from("wallets").select("*").eq("user_id", userId).maybeSingle(),
    ]);
    fail("your profile")(ownProfileRes.error);
    fail("your wallet")(ownWalletRes.error);
    if (ownProfileRes.data) {
      const own = userFromProfile(
        ownProfileRes.data as ProfileRow,
        ownWalletRes.data as WalletRow | null
      );
      isAdmin = own.role === "admin";
      usersById.set(userId, own);
    } else if (authUser && !usersById.has(userId)) {
      // Session exists but the profile row is still being created
      // (AuthProvider's ensureProfile). Keep the user signed in.
      const meta = authUser.user_metadata ?? {};
      const email = authUser.email ?? "";
      const nowIso = new Date().toISOString();
      usersById.set(userId, {
        id: userId,
        name:
          (typeof meta.name === "string" && meta.name) ||
          (typeof meta.full_name === "string" && meta.full_name) ||
          email.split("@")[0] ||
          "ChaneelSwap Member",
        username: email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "") || "user",
        email,
        password: "",
        role: meta.role === "seller" ? "seller" : "buyer",
        country: typeof meta.country === "string" ? meta.country : "",
        kycStatus: "not_submitted",
        createdAt: authUser.created_at ?? nowIso,
        avatarSeed: userId,
        rating: 0,
        ratingScore: 0,
        reviewCount: 0,
        badges: [],
        dealsClosed: 0,
        channelsSold: 0,
        servicesSold: 0,
        memberSince: authUser.created_at ?? nowIso,
        avgResponseHours: 24,
        onTimeDelivery: 100,
        lastActive: nowIso,
        online: true,
        description: "",
        balance: 0,
      });
    }

    const [
      dealsRes,
      chatsRes,
      messagesRes,
      legacyMessagesRes,
      notificationsRes,
      favouritesRes,
      savedRes,
      promotionsRes,
      ddRes,
      kycRes,
    ] = await Promise.all([
      db.from("deals").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      db.from("chats").select("*").limit(LIMIT),
      db.from("messages").select("*").order("created_at", { ascending: true }).limit(LIMIT),
      db.from("deal_messages").select("*").order("created_at", { ascending: true }).limit(LIMIT),
      db
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(LIMIT),
      db.from("favourites").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      db.from("saved_searches").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      db.from("promotions").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      db.from("due_diligence_requests").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      // Own KYC for users; all submissions for admins (RLS decides).
      db.from("kyc_submissions").select("*").order("submitted_at", { ascending: false }).limit(LIMIT),
    ]);
    fail("deals")(dealsRes.error);
    fail("chats")(chatsRes.error);
    fail("messages")(messagesRes.error);
    fail("notifications")(notificationsRes.error);
    fail("favourites")(favouritesRes.error);
    fail("saved searches")(savedRes.error);
    fail("promotions")(promotionsRes.error);
    fail("due diligence")(ddRes.error);
    fail("kyc")(kycRes.error);

    deals = ((dealsRes.data ?? []) as DealRow[]).map(dealFromRow);
    notifications = ((notificationsRes.data ?? []) as NotificationRow[]).map(notificationFromRow);
    favourites = (favouritesRes.data ?? []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      targetType: r.target_type,
      targetId: r.target_id,
      at: r.created_at,
    }));
    savedSearches = (savedRes.data ?? []).map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      name: r.name,
      filters: r.filters ?? {},
      createdAt: r.created_at,
    }));
    promotions = (promotionsRes.data ?? []).map((r: any) => ({
      id: r.id,
      listingId: r.listing_id,
      userId: r.user_id,
      type: r.type,
      price: Number(r.price),
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      grantedBy: r.granted_by,
      createdAt: r.created_at,
    }));
    dueDiligenceRequests = (ddRes.data ?? []).map((r: any) => ({
      id: r.id,
      listingId: r.listing_id,
      requesterId: r.requester_id,
      price: Number(r.price),
      free: r.free,
      status: r.status,
      riskLevel: r.risk_level ?? undefined,
      summary: r.summary ?? undefined,
      createdAt: r.created_at,
      completedAt: r.completed_at ?? undefined,
    }));

    // Latest KYC submission per user -> user.kyc (admin review UI).
    const seenKyc = new Set<string>();
    for (const row of (kycRes.data ?? []) as KycRow[]) {
      if (seenKyc.has(row.user_id)) continue;
      seenKyc.add(row.user_id);
      const u = usersById.get(row.user_id);
      if (u) {
        u.kyc = {
          fullName: row.full_name,
          idType: row.id_type,
          idNumber: row.id_number,
          country: row.country,
          submittedAt: row.submitted_at,
          note: row.note ?? undefined,
        };
        if (row.user_id === userId || isAdmin) {
          // profiles.kyc_status is authoritative; public view blanks it.
          if (u.kycStatus === "not_submitted" && row.status === "pending") u.kycStatus = "pending";
        }
      }
    }

    // Messages: chats/messages mapped back to store thread ids
    // (deal id, or support:<userId>); legacy deal_messages merged.
    const threadByChat = new Map<string, string>();
    const supportUserByChat = new Map<string, string>();
    for (const chat of (chatsRes.data ?? []) as (ChatRow & { support_user_id?: string | null })[]) {
      if (chat.type === "deal" && chat.deal_id) threadByChat.set(chat.id, chat.deal_id);
      else if (chat.type === "support" && chat.support_user_id) {
        threadByChat.set(chat.id, `support:${chat.support_user_id}`);
        supportUserByChat.set(chat.id, chat.support_user_id);
      }
    }
    const byId = new Map<string, ChatMessage>();
    for (const row of (messagesRes.data ?? []) as MessageRow[]) {
      const threadId = threadByChat.get(row.chat_id);
      if (!threadId) continue;
      // Admin replies are stored under the admin's own profile id;
      // in a support thread anyone who is not the customer is the
      // support agent, so the customer sees "ChaneelSwap Support",
      // never the admin's personal name.
      const supportUserId = supportUserByChat.get(row.chat_id);
      const senderId =
        supportUserId && row.sender_id !== supportUserId ? "support-agent" : row.sender_id;
      byId.set(row.id, { id: row.id, dealId: threadId, senderId, text: row.body, at: row.created_at });
    }
    for (const row of (legacyMessagesRes.data ?? []) as any[]) {
      if (!byId.has(row.id)) {
        byId.set(row.id, { id: row.id, dealId: row.deal_id, senderId: row.sender_id, text: row.text, at: row.created_at });
      }
    }
    messages = [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));

    if (isAdmin) {
      // Full profiles + wallets so the admin panel shows real
      // emails, KYC states and balances.
      const [allProfilesRes, allWalletsRes] = await Promise.all([
        db.from("profiles").select("*").limit(LIMIT),
        db.from("wallets").select("*").limit(LIMIT),
      ]);
      fail("all profiles")(allProfilesRes.error);
      fail("all wallets")(allWalletsRes.error);
      const walletByUser = new Map<string, WalletRow>();
      for (const w of (allWalletsRes.data ?? []) as WalletRow[]) walletByUser.set(w.user_id, w);
      for (const row of (allProfilesRes.data ?? []) as ProfileRow[]) {
        const prev = usersById.get(row.id);
        const full = userFromProfile(row, walletByUser.get(row.id) ?? null);
        if (prev?.kyc) full.kyc = prev.kyc;
        usersById.set(row.id, full);
      }
    }
  }

  const settings: SiteSettings = settingsRes.data
    ? settingsFromRow(settingsRes.data as SiteSettingsRow)
    : {
        feeTiers: defaultFeeTiers,
        minFee: defaultMinFee,
        announcement: "",
        supportEmail: siteConfig.supportEmail,
      };
  if (!settings.feeTiers?.length) settings.feeTiers = defaultFeeTiers;

  return {
    userId,
    errors,
    db: {
      version: 4,
      users: [...usersById.values()],
      listings: ((listingsRes.data ?? []) as ListingRow[]).map(listingFromRow),
      services: ((servicesRes.data ?? []) as ServiceRow[]).map(serviceFromRow),
      deals,
      messages,
      notifications,
      reviews: ((reviewsRes.data ?? []) as ReviewRow[]).map(reviewFromRow),
      favourites,
      savedSearches,
      promotions,
      dueDiligenceRequests,
      blogPosts: ((blogRes.data ?? []) as BlogPostRow[]).map(blogPostFromRow),
      settings,
      sessionUserId: userId,
    },
  };
}

// ------------------------------------------------------------------
// Write helpers (one per store action; all throw on failure)
// ------------------------------------------------------------------

function listingRow(l: Listing): Record<string, unknown> {
  return {
    ...listingToRow(l.sellerId, l),
    id: l.id,
    status: l.status,
    featured: l.featured,
    recommended_until: l.recommendedUntil,
    pinned_until: l.pinnedUntil,
    good_price_until: l.goodPriceUntil,
    auto_update_until: l.autoUpdateUntil,
    performance_score: l.performanceScore,
    bumped_at: l.bumpedAt,
    screenshot_urls: l.screenshotUrls ?? [],
  };
}

export async function insertListing(l: Listing): Promise<void> {
  const { error } = await client().from("listings").insert(listingRow(l));
  check(error);
}

export async function updateListingRow(id: string, patch: Partial<Listing>): Promise<void> {
  const row: Record<string, unknown> = { ...listingToRow(patch.sellerId ?? "", patch as Listing) };
  if (patch.sellerId === undefined) delete row.seller_id;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.featured !== undefined) row.featured = patch.featured;
  if (patch.recommendedUntil !== undefined) row.recommended_until = patch.recommendedUntil;
  if (patch.pinnedUntil !== undefined) row.pinned_until = patch.pinnedUntil;
  if (patch.goodPriceUntil !== undefined) row.good_price_until = patch.goodPriceUntil;
  if (patch.autoUpdateUntil !== undefined) row.auto_update_until = patch.autoUpdateUntil;
  if (patch.performanceScore !== undefined) row.performance_score = patch.performanceScore;
  if (patch.bumpedAt !== undefined) row.bumped_at = patch.bumpedAt;
  if (patch.screenshotUrls !== undefined) row.screenshot_urls = patch.screenshotUrls;
  if (Object.keys(row).length === 0) return;
  const { error } = await client().from("listings").update(row).eq("id", id);
  check(error);
}

export async function deleteListingRow(id: string): Promise<void> {
  const { error } = await client().from("listings").delete().eq("id", id);
  check(error);
}

/** Insert a service; returns the slug actually stored (collision-safe). */
export async function insertService(s: Service): Promise<string> {
  const db = client();
  for (let attempt = 0; attempt < 20; attempt++) {
    const slug = attempt === 0 ? s.slug : `${s.slug}-${attempt + 1}`;
    const { error } = await db.from("services").insert({
      ...serviceToRow(s.sellerId, slug, s),
      id: s.id,
      status: s.status,
    });
    if (!error) return slug;
    if (error.code !== "23505") check(error);
  }
  throw new Error("could not allocate a unique service slug");
}

export async function updateServiceStatusRow(id: string, status: Service["status"]): Promise<void> {
  const { error } = await client().from("services").update({ status }).eq("id", id);
  check(error);
}

export async function insertDeal(d: Deal): Promise<void> {
  const { error } = await client().from("deals").insert({
    id: d.id,
    listing_id: d.listingId || null,
    service_id: d.serviceId ?? null,
    buyer_id: d.buyerId,
    seller_id: d.sellerId,
    price: d.price,
    fee: d.fee,
    fee_rate: d.feeRate,
    fee_payer: "buyer",
    buyer_fee: d.buyerFee,
    seller_fee: d.sellerFee,
    deal_type: d.type,
    status: d.status,
    history: d.history,
  });
  check(error);
}

export async function updateDealRow(d: Deal): Promise<void> {
  const { error } = await client()
    .from("deals")
    .update({
      status: d.status,
      history: d.history,
      completed_at: d.completedAt ?? null,
      payout_at: d.payoutAt ?? null,
      delivered_at: d.deliveredAt ?? null,
      auto_complete_at: d.autoCompleteAt ?? null,
    })
    .eq("id", d.id);
  check(error);
}

export async function sendChatMessageRow(m: ChatMessage): Promise<void> {
  const { error } = await client().rpc("send_chat_message", {
    p_id: m.id,
    p_thread: m.dealId,
    p_body: m.text,
  });
  check(error);
}

export async function notifyRow(n: AppNotification): Promise<void> {
  if (!isUuid(n.userId)) return; // local-only pseudo user (demo seed)
  const { error } = await client().rpc("notify_user", {
    p_id: n.id,
    p_user_id: n.userId,
    p_title: n.title,
    p_body: n.body,
    p_link: n.link ?? null,
  });
  check(error);
}

export async function notifyRows(list: AppNotification[]): Promise<void> {
  for (const n of list) await notifyRow(n);
}

export async function markNotificationReadRow(id: string): Promise<void> {
  const { error } = await client().from("notifications").update({ read: true }).eq("id", id);
  check(error);
}

export async function markAllNotificationsReadRow(userId: string): Promise<void> {
  const { error } = await client()
    .from("notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false);
  check(error);
}

export async function updateProfileRow(
  userId: string,
  patch: { name?: string; description?: string; country?: string; avatarUrl?: string }
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.country !== undefined) row.country = patch.country;
  if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
  if (Object.keys(row).length === 0) return;
  const { error } = await client().from("profiles").update(row).eq("id", userId);
  check(error);
}

export async function submitKycRow(data: {
  fullName: string;
  idType: string;
  idNumber: string;
  country: string;
}): Promise<void> {
  const { error } = await client().rpc("submit_kyc", {
    p_full_name: data.fullName,
    p_id_type: data.idType,
    p_id_number: data.idNumber,
    p_country: data.country,
  });
  check(error);
}

export async function decideKycRow(userId: string, approve: boolean): Promise<void> {
  const { error } = await client().rpc("decide_kyc", { p_user_id: userId, p_approve: approve });
  check(error);
}

export async function insertFavouriteRow(f: Favourite): Promise<void> {
  const { error } = await client().from("favourites").insert({
    id: f.id,
    user_id: f.userId,
    target_type: f.targetType,
    target_id: f.targetId,
  });
  if (error && error.code !== "23505") check(error);
}

export async function deleteFavouriteRow(f: Pick<Favourite, "userId" | "targetType" | "targetId">): Promise<void> {
  const { error } = await client()
    .from("favourites")
    .delete()
    .eq("user_id", f.userId)
    .eq("target_type", f.targetType)
    .eq("target_id", f.targetId);
  check(error);
}

export async function insertSavedSearchRow(s: SavedSearch): Promise<void> {
  const { error } = await client().from("saved_searches").insert({
    id: s.id,
    user_id: s.userId,
    name: s.name,
    filters: s.filters,
  });
  check(error);
}

export async function deleteSavedSearchRow(id: string): Promise<void> {
  const { error } = await client().from("saved_searches").delete().eq("id", id);
  check(error);
}

export async function insertReviewRow(r: Review): Promise<void> {
  const db = client();
  const { error } = await db.from("reviews").insert({
    id: r.id,
    target_type: r.targetType,
    target_id: r.targetId,
    author_id: r.authorId,
    author_name: r.authorName,
    rating: r.rating,
    title: r.title,
    text: r.text,
    tags: r.tags,
    status: r.status,
    sample: false,
    deal_id: r.dealId && isUuid(r.dealId) ? r.dealId : null,
  });
  check(error);
  const { error: aggError } = await db.rpc("recompute_review_aggregates", {
    p_target_type: r.targetType,
    p_target_id: r.targetId,
  });
  check(aggError);
}

export async function moderateReviewRow(r: Review): Promise<void> {
  const db = client();
  const { error } = await db.from("reviews").update({ status: r.status }).eq("id", r.id);
  check(error);
  const { error: aggError } = await db.rpc("recompute_review_aggregates", {
    p_target_type: r.targetType,
    p_target_id: r.targetId,
  });
  check(aggError);
}

/** Insert a blog post; returns the slug actually stored. */
export async function insertBlogRow(p: BlogPost): Promise<string> {
  const db = client();
  for (let attempt = 0; attempt < 20; attempt++) {
    const slug = attempt === 0 ? p.slug : `${p.slug}-${attempt + 1}`;
    const { error } = await db.from("blog_posts").insert({
      id: p.id,
      slug,
      title: p.title,
      category: p.category,
      topics: p.topics,
      excerpt: p.excerpt,
      author: p.author,
      date: p.date,
      read_minutes: p.readMinutes,
      tldr: p.tldr,
      sections: p.sections,
      published: p.published,
    });
    if (!error) return slug;
    if (error.code !== "23505") check(error);
  }
  throw new Error("could not allocate a unique blog slug");
}

export async function updateBlogRow(id: string, patch: Partial<BlogPost>): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.slug !== undefined) row.slug = patch.slug;
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.topics !== undefined) row.topics = patch.topics;
  if (patch.excerpt !== undefined) row.excerpt = patch.excerpt;
  if (patch.author !== undefined) row.author = patch.author;
  if (patch.date !== undefined) row.date = patch.date;
  if (patch.readMinutes !== undefined) row.read_minutes = patch.readMinutes;
  if (patch.tldr !== undefined) row.tldr = patch.tldr;
  if (patch.sections !== undefined) row.sections = patch.sections;
  if (patch.published !== undefined) row.published = patch.published;
  if (Object.keys(row).length === 0) return;
  const { error } = await client().from("blog_posts").update(row).eq("id", id);
  check(error);
}

export async function deleteBlogRow(id: string): Promise<void> {
  const { error } = await client().from("blog_posts").delete().eq("id", id);
  check(error);
}

export async function updateSettingsRow(s: SiteSettings): Promise<void> {
  const { error } = await client()
    .from("site_settings")
    .update({
      fee_tiers: s.feeTiers,
      min_fee: s.minFee,
      announcement: s.announcement,
      support_email: s.supportEmail,
    })
    .eq("id", 1);
  check(error);
}

export async function applyPromotionRow(p: Promotion, listing: Listing): Promise<void> {
  const { error } = await client().rpc("apply_promotion", {
    p_id: p.id,
    p_listing_id: p.listingId,
    p_type: p.type,
    p_granted_by: p.grantedBy,
    p_windows: {
      endsAt: p.endsAt,
      recommendedUntil: listing.recommendedUntil,
      pinnedUntil: listing.pinnedUntil,
      goodPriceUntil: listing.goodPriceUntil,
      autoUpdateUntil: listing.autoUpdateUntil,
      performanceScore: listing.performanceScore,
      bumpedAt: listing.bumpedAt,
    },
  });
  check(error);
}

export async function requestDueDiligenceRow(
  request: DueDiligenceRequest
): Promise<{ price: number; free: boolean }> {
  const { data, error } = await client().rpc("request_due_diligence", {
    p_id: request.id,
    p_listing_id: request.listingId,
  });
  check(error);
  const result = data as { price: number; free: boolean };
  return { price: Number(result.price), free: Boolean(result.free) };
}

export async function decideDueDiligenceRow(
  request: DueDiligenceRequest,
  decision: "in_progress" | "completed" | "rejected",
  opts: { riskLevel?: string; summary?: string }
): Promise<void> {
  const db = client();
  const { error } = await db
    .from("due_diligence_requests")
    .update({
      status: decision,
      risk_level: opts.riskLevel ?? request.riskLevel ?? null,
      summary: opts.summary ?? request.summary ?? null,
      completed_at: decision === "completed" ? new Date().toISOString() : request.completedAt ?? null,
    })
    .eq("id", request.id);
  check(error);
  if (decision === "completed") {
    const { error: listingError } = await db
      .from("listings")
      .update({ verified: true })
      .eq("id", request.listingId);
    check(listingError);
  }
  if (decision === "rejected" && request.price > 0) {
    const { error: refundError } = await db.rpc("wallet_credit_admin", {
      p_user_id: request.requesterId,
      p_amount: request.price,
      p_entry_type: "due_diligence_refund",
      p_reference_type: "due_diligence",
      p_reference_id: request.id,
      p_key: `due-diligence:${request.id}:refund`,
    });
    check(refundError);
  }
}

export async function grantBalanceRow(userId: string, amount: number): Promise<void> {
  const { error } = await client().rpc("wallet_credit_admin", {
    p_user_id: userId,
    p_amount: amount,
    p_entry_type: "admin_grant",
    p_reference_type: "admin_grant",
    p_reference_id: null,
    p_key: `admin-grant:${userId}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`,
  });
  check(error);
}

export async function applyDealCompletionRow(dealId: string): Promise<void> {
  const { error } = await client().rpc("apply_deal_completion", { p_deal_id: dealId });
  check(error);
}

export async function applyDealRefundRow(dealId: string, amount: number): Promise<void> {
  const { error } = await client().rpc("apply_deal_refund", {
    p_deal_id: dealId,
    p_amount: amount,
  });
  check(error);
}

/** Subscribe to DB changes; returns an unsubscribe function. */
export function subscribeRemoteChanges(onChange: () => void): () => void {
  const db = getBrowserClient();
  if (!db) return () => {};
  const channel = db.channel("chaneelswap-store-sync");
  for (const table of ["listings", "services", "deals", "messages", "notifications", "reviews", "blog_posts"]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, () => onChange());
  }
  channel.subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}
