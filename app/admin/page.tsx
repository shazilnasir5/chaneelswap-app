"use client";

import { VerifiedSeal } from "@/components/VerifiedSeal";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AdminBlogPanel from "@/components/AdminBlogPanel";
import AdminListingForm from "@/components/AdminListingForm";
import { ChannelAvatar } from "@/components/ChannelCard";
import { AvatarCircle } from "@/components/DealsList";
import { useToast } from "@/components/Toast";
import {
  PROMOTION_CATALOG,
  PROMOTION_TYPES,
  calculateFee,
  feeTierBandLabel,
  formatSubs,
  formatUsd,
  hasGoodPrice,
  isAutoUpdating,
  isPinned,
  isRecommended,
  siteConfig,
} from "@/lib/config";
import { dealStatusLabels, dealSubjectName, dealTypeLabels, useStore } from "@/lib/store";
import ThemedSelect from "../../components/ThemedSelect";
import type {
  Deal,
  DealStatus,
  Listing,
  ListingStatus,
  PromotionType,
  RiskLevel,
  SiteSettings,
} from "@/lib/types";

type Tab =
  | "overview"
  | "add-channel"
  | "listings"
  | "blog"
  | "kyc"
  | "deals"
  | "services"
  | "reviews"
  | "promotions"
  | "diligence"
  | "users"
  | "chats"
  | "settings";

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "add-channel", label: "＋ Add Channel" },
  { id: "listings", label: "Listings" },
  { id: "blog", label: "Blog" },
  { id: "kyc", label: "KYC" },
  { id: "deals", label: "Deals" },
  { id: "services", label: "Services" },
  { id: "reviews", label: "Reviews" },
  { id: "promotions", label: "Promotions" },
  { id: "diligence", label: "Due Diligence" },
  { id: "users", label: "Users" },
  { id: "chats", label: "Support" },
  { id: "settings", label: "Settings" },
];

function listingBadge(status: ListingStatus): string {
  switch (status) {
    case "live":
      return "bg-emerald-100 text-emerald-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "rejected":
      return "bg-red-100 text-red-800";
    case "sold":
      return "bg-violet-100 text-violet-800";
    case "paused":
      return "bg-slate-200 text-slate-700";
  }
}

function dealBadge(status: DealStatus): string {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800";
    case "cancelled":
    case "refunded":
      return "bg-red-100 text-red-800";
    case "buyer_confirmed":
    case "service_delivered":
      return "bg-teal-100 text-teal-800";
    case "awaiting_payment":
    case "pending_seller":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-blue-100 text-blue-800";
  }
}

function kycBadge(status: string): string {
  switch (status) {
    case "approved":
      return "bg-emerald-100 text-emerald-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "rejected":
      return "bg-red-100 text-red-800";
    default:
      return "bg-slate-200 text-slate-700";
  }
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function stars(rating: number): string {
  const full = Math.round(rating);
  return "★".repeat(full) + "☆".repeat(Math.max(0, 5 - full));
}

interface DealAction {
  label: string;
  next?: DealStatus;
  deliverService?: boolean;
  danger?: boolean;
}

/** Next admin action(s) available for a deal, by type and current status. */
function dealActions(deal: Deal): DealAction[] {
  const base: DealAction[] = [];
  if (deal.type === "service") {
    switch (deal.status) {
      case "awaiting_payment":
        base.push({ label: "Confirm payment", next: "payment_held" });
        break;
      case "payment_held":
        base.push({ label: "Start work", next: "service_in_progress" });
        break;
      case "service_in_progress":
        base.push({ label: "Mark delivered", deliverService: true });
        break;
      case "service_delivered":
        base.push({ label: "Confirm & complete", next: "completed" });
        break;
      default:
        break;
    }
  } else if (deal.type === "instant") {
    switch (deal.status) {
      case "awaiting_payment":
        base.push({ label: "Confirm payment", next: "payment_held" });
        break;
      case "payment_held":
        base.push({ label: "Grant instant access", next: "buyer_confirmed" });
        break;
      case "buyer_confirmed":
        base.push({ label: "Release escrow", next: "completed" });
        break;
      default:
        break;
    }
  } else {
    switch (deal.status) {
      case "pending_seller":
        base.push({ label: "Mark seller accepted", next: "awaiting_payment" });
        break;
      case "awaiting_payment":
        base.push({ label: "Confirm payment", next: "payment_held" });
        break;
      case "payment_held":
        base.push({ label: "Agent invited", next: "transfer_invite" });
        break;
      case "transfer_invite":
        base.push({ label: "Buyer review access", next: "buyer_review" });
        break;
      case "buyer_review":
        base.push({ label: "Start 7-day wait", next: "transfer_waiting" });
        break;
      case "transfer_waiting":
        base.push({ label: "Buyer confirmed", next: "buyer_confirmed" });
        break;
      case "buyer_confirmed":
        base.push({ label: "Release escrow", next: "completed" });
        break;
      default:
        break;
    }
  }
  if (deal.status !== "completed" && deal.status !== "cancelled" && deal.status !== "refunded") {
    base.push({ label: "Cancel", next: "cancelled", danger: true });
    base.push({ label: "Refund", next: "refunded", danger: true });
  }
  return base;
}

export default function AdminPage() {
  const {
    db,
    user,
    ready,
    adminCreateListing,
    updateListing,
    deleteListing,
    createBlogPost,
    updateBlogPost,
    deleteBlogPost,
    setListingStatus,
    toggleFeatured,
    setListingVerified,
    setListingInstant,
    decideKyc,
    advanceDeal,
    deliverService,
    setServiceStatus,
    moderateReview,
    grantPromotion,
    grantBalance,
    decideDueDiligence,
    updateSettings,
    replySupportMessage,
    userById,
    listingById,
    serviceById,
  } = useStore();

  const toast = useToast();
  const [tab, setTab] = useState<Tab>("overview");
  // Listing form state: null = create mode; a listing = editing it.
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [listingFormKey, setListingFormKey] = useState(0);
  const [blogNewSignal, setBlogNewSignal] = useState(0);
  const [chatDealId, setChatDealId] = useState<string>("");
  const [chatSupportThreadId, setChatSupportThreadId] = useState<string>("");
  const [chatView, setChatView] = useState<"support" | "deal">("support");
  const [supportReplyDraft, setSupportReplyDraft] = useState("");
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(db.settings);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [previewPrice, setPreviewPrice] = useState("5000");
  const [balanceInputs, setBalanceInputs] = useState<Record<string, string>>({});
  const [grantListingId, setGrantListingId] = useState("");
  const [grantType, setGrantType] = useState<PromotionType>("recommended");
  const [ddRisk, setDdRisk] = useState<Record<string, RiskLevel>>({});
  const [ddSummary, setDdSummary] = useState<Record<string, string>>({});

  // Keep the settings form in sync when the store finishes loading.
  useEffect(() => {
    if (ready) setSettingsDraft(db.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Support threads the admin has opened (per admin account, this
  // browser) so unread counts clear once a thread is read.
  const [supportReadMarks, setSupportReadMarks] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!user) return;
    try {
      const raw = window.localStorage.getItem(`chaneelswap-support-read-${user.id}`);
      if (raw) setSupportReadMarks(JSON.parse(raw) as Record<string, string>);
    } catch {
      // storage unavailable — unread falls back to "awaiting reply"
    }
    // Deep link from support notifications: /admin?tab=support
    if (new URLSearchParams(window.location.search).get("tab") === "support") setTab("chats");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  function markSupportThreadRead(threadId: string) {
    if (!user) return;
    setSupportReadMarks((prev) => {
      const next = { ...prev, [threadId]: new Date().toISOString() };
      try {
        window.localStorage.setItem(`chaneelswap-support-read-${user.id}`, JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }

  const stats = useMemo(() => {
    const completed = db.deals.filter((d) => d.status === "completed");
    const active = db.deals.filter(
      (d) => d.status !== "completed" && d.status !== "cancelled" && d.status !== "refunded"
    );
    const nowMs = Date.now();
    return {
      totalUsers: db.users.length,
      liveListings: db.listings.filter((l) => l.status === "live").length,
      pendingListings: db.listings.filter((l) => l.status === "pending").length,
      activeDeals: active.length,
      completedDeals: completed.length,
      escrowVolume: completed.reduce((sum, d) => sum + d.price + d.buyerFee, 0),
      pendingKyc: db.users.filter((u) => u.kycStatus === "pending").length,
      liveServices: db.services.filter((s) => s.status === "live").length,
      pendingServices: db.services.filter((s) => s.status === "pending").length,
      pendingReviews: db.reviews.filter((r) => r.status === "pending").length,
      openDiligence: db.dueDiligenceRequests.filter((r) => r.status === "requested" || r.status === "in_progress").length,
      activePromotions: db.promotions.filter((p) => p.endsAt !== null && new Date(p.endsAt).getTime() > nowMs).length,
      totalBalances: db.users.reduce((sum, u) => sum + u.balance, 0),
      totalListings: db.listings.length,
      publishedPosts: db.blogPosts.filter((p) => p.published).length,
      draftPosts: db.blogPosts.filter((p) => !p.published).length,
    };
  }, [db]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">
        Loading admin panel…
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl">
            🔒
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">Admin access only</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            This area is reserved for {siteConfig.name} administrators.{" "}
            {user
              ? "Your account does not have admin permissions. If you believe this is a mistake, contact support."
              : "Please sign in with an admin account to continue."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!user && (
              <Link href="/login" className="btn-primary">
                Sign in
              </Link>
            )}
            <Link href="/" className="btn-secondary">
              Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingKycUsers = db.users.filter((u) => u.kycStatus === "pending");
  const decidedKycUsers = db.users.filter((u) => u.kycStatus === "approved" || u.kycStatus === "rejected");
  const selectedChatDeal: Deal | undefined = db.deals.find((d) => d.id === chatDealId) ?? db.deals[0];
  const chatMessages = selectedChatDeal
    ? db.messages.filter((m) => m.dealId === selectedChatDeal.id)
    : [];
  const supportThreads = Array.from(new Set(
    db.messages
      .map((m) => m.dealId)
      .filter((threadId) => threadId.startsWith("support:"))
  ))
    .map((threadId) => {
      const messages = db.messages
        .filter((m) => m.dealId === threadId)
        .slice()
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
      const customerId = threadId.slice("support:".length);
      // Unread = customer messages after the later of (last time the
      // admin opened this thread, last support reply).
      const lastReplyAt = messages.find((m) => m.senderId === "support-agent")?.at ?? "";
      const readAt = supportReadMarks[threadId] ?? "";
      const unreadAfter = readAt > lastReplyAt ? readAt : lastReplyAt;
      const unread = messages.filter(
        (m) => m.senderId !== "support-agent" && m.at > unreadAfter
      ).length;
      return { threadId, customerId, customer: userById(customerId), messages, unread };
    })
    .sort((a, b) => new Date(b.messages[0]?.at ?? 0).getTime() - new Date(a.messages[0]?.at ?? 0).getTime());
  const selectedSupportThread =
    supportThreads.find((thread) => thread.threadId === chatSupportThreadId) ?? supportThreads[0];
  const supportUnreadTotal = supportThreads.reduce((sum, t) => sum + t.unread, 0);

  const previewValue = Number(previewPrice) || 0;
  const preview = calculateFee(previewValue, {
    tiers: settingsDraft.feeTiers,
    minFee: settingsDraft.minFee,
  });

  function updateTierPercent(over: number, raw: string) {
    const value = raw === "" ? 0 : Number(raw);
    setSettingsDraft((s) => ({
      ...s,
      feeTiers: s.feeTiers.map((t) => (t.over === over ? { ...t, percent: Number.isNaN(value) ? 0 : value } : t)),
    }));
    setSettingsSaved(false);
  }

  function saveSettings() {
    const cleaned: SiteSettings = {
      ...settingsDraft,
      feeTiers: settingsDraft.feeTiers.map((t) => ({ ...t, percent: Math.max(0, t.percent) })),
      minFee: Math.max(0, settingsDraft.minFee),
    };
    updateSettings(cleaned);
    setSettingsDraft(cleaned);
    setSettingsSaved(true);
  }

  function confirmDealAction(deal: Deal, action: DealAction) {
    const subject = dealSubjectName(db, deal);
    const target = action.deliverService ? "Delivered — awaiting your confirmation" : action.next ? dealStatusLabels[action.next] : "";
    const ok = window.confirm(
      `${action.label} for "${subject}"?\n\nStatus will change to: ${target}. Both parties will be notified.`
    );
    if (!ok) return;
    if (action.deliverService) deliverService(deal.id);
    else if (action.next) advanceDeal(deal.id, action.next);
  }

  const sellerUsers = db.users; // one account buys and sells — any user can own a listing

  function openAddChannel() {
    setEditingListing(null);
    setListingFormKey((k) => k + 1);
    setTab("add-channel");
  }

  function openEditListing(listing: Listing) {
    setEditingListing(listing);
    setListingFormKey((k) => k + 1);
    setTab("add-channel");
  }

  function confirmDeleteListing(listing: Listing) {
    const ok = window.confirm(
      `Delete "${listing.channelName}" permanently?\n\nThis removes the listing, its promotions and any due-diligence requests for it. Deals already started are not deleted. This cannot be undone.`
    );
    if (!ok) return;
    deleteListing(listing.id);
    toast(`"${listing.channelName}" deleted`, "success");
  }

  function tabCount(id: Tab): number | undefined {
    switch (id) {
      case "kyc":
        return stats.pendingKyc;
      case "listings":
        return stats.pendingListings;
      case "blog":
        return stats.draftPosts;
      case "services":
        return stats.pendingServices;
      case "reviews":
        return stats.pendingReviews;
      case "diligence":
        return stats.openDiligence;
      case "chats":
        return supportUnreadTotal;
      default:
        return undefined;
    }
  }

  const sortedReviews = [...db.reviews].sort((a, b) => {
    const rank = (s: string) => (s === "pending" ? 0 : s === "published" ? 1 : 2);
    return rank(a.status) - rank(b.status) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-blue">Admin panel</p>
          <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
            {siteConfig.name} <span className="gradient-text">control room</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Add and edit channels, publish blog posts, review listings and services, verify sellers, run due diligence, move escrow deals forward and manage site settings.
          </p>
        </div>
        <span className="badge bg-violet-100 text-violet-800">Signed in as {user.name} (admin)</span>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const count = tabCount(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={
                tab === t.id
                  ? "rounded-lg border border-[var(--selected-border)] bg-[var(--selected-bg)] px-4 py-2 text-sm font-semibold text-[var(--selected-text)] dark:border-transparent dark:bg-brand-gradient dark:text-white dark:shadow-sm"
                  : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              }
            >
              {t.label}
              {count !== undefined && count > 0 && (
                <span className="ml-2 rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ---------------- Overview ---------------- */}
      {tab === "overview" && (
        <div className="mt-6">
          <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h2 className="font-extrabold text-slate-900">Quick actions</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Add a channel to the marketplace or publish a blog post — both go live straight away.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn-primary !px-6 !py-3" onClick={openAddChannel}>
                ＋ Add Channel
              </button>
              <button
                type="button"
                className="btn-secondary !px-6 !py-3"
                onClick={() => {
                  setTab("blog");
                  setBlogNewSignal((n) => n + 1);
                }}
              >
                Write blog post
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "Total users", value: String(stats.totalUsers), hint: "All registered accounts" },
              { label: "Live listings", value: String(stats.liveListings), hint: "Visible on the marketplace" },
              { label: "Pending listings", value: String(stats.pendingListings), hint: "Waiting for review" },
              { label: "Pending KYC", value: String(stats.pendingKyc), hint: "Identity checks to decide" },
              { label: "Active deals", value: String(stats.activeDeals), hint: "In escrow right now" },
              { label: "Completed deals", value: String(stats.completedDeals), hint: "Escrow released" },
              {
                label: "Escrow volume (completed)",
                value: formatUsd(stats.escrowVolume),
                hint: "Price + buyer fee on finished deals",
              },
              { label: "Live services", value: String(stats.liveServices), hint: `${stats.pendingServices} waiting for review` },
              { label: "Active promotions", value: String(stats.activePromotions), hint: "Boosts running right now" },
              { label: "Open due diligence", value: String(stats.openDiligence), hint: "Reports to complete" },
              { label: "Reviews to moderate", value: String(stats.pendingReviews), hint: "Pending review queue" },
              { label: "User balances (total)", value: formatUsd(stats.totalBalances), hint: "Balances across accounts" },
              { label: "Blog posts", value: String(stats.publishedPosts), hint: `${stats.draftPosts} draft${stats.draftPosts === 1 ? "" : "s"} unpublished` },
            ].map((s) => (
              <div key={s.label} className="card p-5">
                <div className="text-2xl font-extrabold text-slate-900">{s.value}</div>
                <div className="mt-1 text-sm font-semibold text-slate-700">{s.label}</div>
                <div className="text-xs text-slate-500">{s.hint}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="font-bold text-slate-900">Needs your attention</h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>
                  {stats.pendingListings} listing{stats.pendingListings === 1 ? "" : "s"} waiting for approval —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("listings")}>
                    review listings
                  </button>
                </li>
                <li>
                  {stats.pendingServices} service{stats.pendingServices === 1 ? "" : "s"} waiting for approval —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("services")}>
                    review services
                  </button>
                </li>
                <li>
                  {stats.pendingKyc} KYC submission{stats.pendingKyc === 1 ? "" : "s"} to decide —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("kyc")}>
                    review KYC
                  </button>
                </li>
                <li>
                  {stats.openDiligence} due-diligence report{stats.openDiligence === 1 ? "" : "s"} open —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("diligence")}>
                    open due diligence
                  </button>
                </li>
                <li>
                  {stats.pendingReviews} review{stats.pendingReviews === 1 ? "" : "s"} to moderate —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("reviews")}>
                    moderate reviews
                  </button>
                </li>
                <li>
                  {stats.activeDeals} active deal{stats.activeDeals === 1 ? "" : "s"} in escrow —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("deals")}>
                    open deals
                  </button>
                </li>
                <li>
                  {stats.draftPosts} blog draft{stats.draftPosts === 1 ? "" : "s"} unpublished —{" "}
                  <button type="button" className="font-semibold text-brand-blue hover:underline" onClick={() => setTab("blog")}>
                    open blog
                  </button>
                </li>
              </ul>
            </div>
            <div className="card p-5">
              <h2 className="font-bold text-slate-900">Recent deals</h2>
              {db.deals.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No deals yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {db.deals.slice(0, 5).map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3">
                      <Link href={`/deals/${d.id}`} className="font-semibold text-brand-blue hover:underline">
                        {dealSubjectName(db, d)}
                      </Link>
                      <span className={`badge ${dealBadge(d.status)}`}>{dealStatusLabels[d.status]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Add / Edit channel ---------------- */}
      {tab === "add-channel" && (
        <div className="card mt-6 p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            {editingListing ? `Edit listing — ${editingListing.channelName}` : "Add a channel"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {editingListing
              ? "Update any field, reassign the seller, or switch badges and promotions on or off. Changes apply immediately."
              : "New channels go live on the marketplace as soon as you save (or pick another status below). Advanced metrics are optional — blanks are auto-filled from monthly views and revenue."}
          </p>
          <div className="mt-5">
            <AdminListingForm
              key={listingFormKey}
              sellers={sellerUsers}
              initial={editingListing}
              onCreate={(data, opts) => {
                const created = adminCreateListing(data, opts);
                toast(
                  created.status === "live"
                    ? `"${created.channelName}" is now live on the marketplace`
                    : `"${created.channelName}" added (${created.status})`,
                  "success"
                );
                setEditingListing(null);
                setListingFormKey((k) => k + 1);
                setTab("listings");
              }}
              onUpdate={(id, patch) => {
                updateListing(id, patch);
                toast(`"${patch.channelName ?? "Listing"}" updated`, "success");
                setEditingListing(null);
                setTab("listings");
              }}
              onCancel={() => {
                setEditingListing(null);
                setTab("listings");
              }}
            />
          </div>
        </div>
      )}

      {/* ---------------- Listings ---------------- */}
      {tab === "listings" && (
        <>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {stats.totalListings === 0
              ? "No listings yet — add your first channel."
              : `${stats.totalListings} listing${stats.totalListings === 1 ? "" : "s"} · ${stats.liveListings} live · ${stats.pendingListings} pending`}
          </p>
          <button type="button" className="btn-primary" onClick={openAddChannel}>
            ＋ Add Channel
          </button>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Channel</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Verified / Instant</th>
                <th className="px-4 py-3 font-semibold">Score</th>
                <th className="px-4 py-3 font-semibold">Promotions</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.listings.map((l) => {
                const seller = userById(l.sellerId);
                return (
                  <tr key={l.id} className="border-b border-slate-100 align-top">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ChannelAvatar listing={l} />
                        <div>
                          <div className="font-bold text-slate-900">{l.channelName}</div>
                          <div className="text-xs text-slate-500">
                            {l.niche} · {formatSubs(l.subscribers)} subs · {l.monetized ? "Monetized" : "Not monetized"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {seller ? (
                        <>
                          <div className="font-medium">{seller.name}</div>
                          <div className="text-xs text-slate-500">{seller.email}</div>
                        </>
                      ) : (
                        "Unknown"
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatUsd(l.price)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${listingBadge(l.status)}`}>{l.status}</span>
                      <button
                        type="button"
                        onClick={() => toggleFeatured(l.id)}
                        title={l.featured ? "Remove from featured" : "Mark as featured"}
                        className={`ml-2 text-xl leading-none ${l.featured ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}
                      >
                        ★
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => setListingVerified(l.id, !l.verified)}
                          className={`badge w-fit ${l.verified ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}
                          title="Toggle Verified (due-diligence) badge"
                        >
                          {l.verified ? <span className="inline-flex items-center gap-1"><VerifiedSeal className="h-3.5 w-3.5" /> Verified</span> : "Not verified"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setListingInstant(l.id, !l.instant)}
                          className={`badge w-fit ${l.instant ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-500"}`}
                          title="Toggle Instant Buy availability"
                        >
                          {l.instant ? "⚡ Instant" : "No instant"}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {l.performanceScore !== null ? `${l.performanceScore}/100` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {isPinned(l) && <span className="badge bg-red-100 text-red-800">Pinned</span>}
                        {isRecommended(l) && <span className="badge bg-emerald-100 text-emerald-800">Top</span>}
                        {hasGoodPrice(l) && <span className="badge bg-amber-100 text-amber-800">Good price</span>}
                        {isAutoUpdating(l) && <span className="badge bg-blue-100 text-blue-800">Auto-update</span>}
                        {!isPinned(l) && !isRecommended(l) && !hasGoodPrice(l) && !isAutoUpdating(l) && (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {l.status !== "live" && l.status !== "sold" && (
                          <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => setListingStatus(l.id, "live")}>
                            Approve
                          </button>
                        )}
                        {l.status === "live" && (
                          <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" onClick={() => setListingStatus(l.id, "paused")}>
                            Pause
                          </button>
                        )}
                        {l.status === "paused" && (
                          <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" onClick={() => setListingStatus(l.id, "live")}>
                            Resume
                          </button>
                        )}
                        {l.status !== "rejected" && l.status !== "sold" && (
                          <button type="button" className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => setListingStatus(l.id, "rejected")}>
                            Reject
                          </button>
                        )}
                        <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" onClick={() => toggleFeatured(l.id)}>
                          {l.featured ? "Unfeature" : "Feature"}
                        </button>
                        <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => openEditListing(l)}>
                          Edit
                        </button>
                        <Link href={`/channel/${l.id}`} className="btn-secondary !px-3 !py-1.5 !text-xs" target="_blank">
                          View ↗
                        </Link>
                        <button type="button" className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => confirmDeleteListing(l)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {db.listings.length === 0 && (
            <div className="p-8 text-center">
              <p className="font-bold text-slate-900">No listings yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                The marketplace is empty. Add your first channel and it will appear here and on the public marketplace.
              </p>
              <button type="button" className="btn-primary mt-4" onClick={openAddChannel}>
                ＋ Add your first channel
              </button>
            </div>
          )}
        </div>
        </>
      )}

      {/* ---------------- Blog ---------------- */}
      {tab === "blog" && (
        <AdminBlogPanel
          posts={db.blogPosts}
          newPostSignal={blogNewSignal}
          onCreate={(data) => {
            const post = createBlogPost(data);
            toast(post.published ? `"${post.title}" published` : `"${post.title}" saved as draft`, "success");
          }}
          onUpdate={(id, patch) => {
            updateBlogPost(id, patch);
            toast("Blog post updated", "success");
          }}
          onDelete={(id) => {
            deleteBlogPost(id);
            toast("Blog post deleted", "success");
          }}
        />
      )}

      {/* ---------------- KYC ---------------- */}
      {tab === "kyc" && (
        <div className="mt-6 space-y-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Pending verification ({pendingKycUsers.length})
            </h2>
            {pendingKycUsers.length === 0 ? (
              <div className="card mt-3 p-5 text-sm text-slate-500">Nothing waiting — all submissions have been decided.</div>
            ) : (
              <div className="mt-3 grid gap-4 lg:grid-cols-2">
                {pendingKycUsers.map((u) => (
                  <div key={u.id} className="card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500">
                          {u.email} · {u.country} · {u.role}
                        </div>
                      </div>
                      <span className={`badge ${kycBadge(u.kycStatus)}`}>{u.kycStatus}</span>
                    </div>
                    {u.kyc ? (
                      <dl className="mt-4 space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                        <div><span className="font-semibold">Full name:</span> {u.kyc.fullName}</div>
                        <div><span className="font-semibold">ID type:</span> {u.kyc.idType}</div>
                        <div><span className="font-semibold">ID number:</span> {u.kyc.idNumber}</div>
                        <div><span className="font-semibold">Country:</span> {u.kyc.country}</div>
                        <div><span className="font-semibold">Submitted:</span> {formatDateTime(u.kyc.submittedAt)}</div>
                        {u.kyc.note && <div><span className="font-semibold">Note:</span> {u.kyc.note}</div>}
                      </dl>
                    ) : (
                      <p className="mt-4 text-sm text-slate-500">No submission details stored.</p>
                    )}
                    <div className="mt-4 flex gap-2">
                      <button type="button" className="btn-primary !px-4 !py-2" onClick={() => decideKyc(u.id, true)}>
                        Approve
                      </button>
                      <button type="button" className="btn-danger" onClick={() => decideKyc(u.id, false)}>
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Decided ({decidedKycUsers.length})</h2>
            <div className="card mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                    <th className="px-4 py-3 font-semibold">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {decidedKycUsers.map((u) => (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {u.kyc ? `${u.kyc.idType} · ${u.kyc.idNumber}` : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{u.kyc ? formatDate(u.kyc.submittedAt) : "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`badge ${kycBadge(u.kycStatus)}`}>{u.kycStatus}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {decidedKycUsers.length === 0 && <p className="p-5 text-sm text-slate-500">No decisions yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Deals ---------------- */}
      {tab === "deals" && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Buyer</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Fee</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.deals.map((d) => {
                const buyer = userById(d.buyerId);
                const seller = userById(d.sellerId);
                return (
                  <tr key={d.id} className="border-b border-slate-100 align-top">
                    <td className="px-4 py-3">
                      <Link href={`/deals/${d.id}`} className="font-bold text-brand-blue hover:underline">
                        {dealSubjectName(db, d)}
                      </Link>
                      <div className="text-xs text-slate-500">Started {formatDate(d.createdAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge bg-slate-100 text-slate-700">{dealTypeLabels[d.type]}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{buyer?.name ?? "Unknown"}</td>
                    <td className="px-4 py-3 text-slate-700">{seller?.name ?? "Unknown"}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatUsd(d.price)}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatUsd(d.fee)}
                      <div className="text-xs text-slate-500">
                        {d.feeRate}% · paid by buyer
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${dealBadge(d.status)}`}>{dealStatusLabels[d.status]}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {dealActions(d).map((a) => (
                          <button
                            key={a.label}
                            type="button"
                            className={a.danger ? "btn-danger !px-3 !py-1.5 !text-xs" : "btn-primary !px-3 !py-1.5 !text-xs"}
                            onClick={() => confirmDealAction(d, a)}
                          >
                            {a.label}
                          </button>
                        ))}
                        <Link href={`/deals/${d.id}`} className="btn-secondary !px-3 !py-1.5 !text-xs">
                          Open deal
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {db.deals.length === 0 && <p className="p-5 text-sm text-slate-500">No deals yet.</p>}
        </div>
      )}

      {/* ---------------- Services ---------------- */}
      {tab === "services" && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">Seller</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Rating / Deals</th>
                <th className="px-4 py-3 font-semibold">Delivery</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.services.map((s) => {
                const seller = userById(s.sellerId);
                return (
                  <tr key={s.id} className="border-b border-slate-100 align-top">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{s.title}</div>
                      <div className="text-xs text-slate-500">{s.category} · /{s.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{seller?.name ?? "Unknown"}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{formatUsd(s.price)}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <span className="text-amber-500">{stars(s.rating)}</span> {s.rating.toFixed(1)} · {s.deals} deals
                    </td>
                    <td className="px-4 py-3 text-slate-700">{s.deliveryDays} day{s.deliveryDays === 1 ? "" : "s"}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${s.status === "live" ? "bg-emerald-100 text-emerald-800" : s.status === "pending" ? "bg-amber-100 text-amber-800" : s.status === "rejected" ? "bg-red-100 text-red-800" : "bg-slate-200 text-slate-700"}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {s.status !== "live" && (
                          <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => setServiceStatus(s.id, "live")}>
                            Approve
                          </button>
                        )}
                        {s.status === "live" && (
                          <button type="button" className="btn-secondary !px-3 !py-1.5 !text-xs" onClick={() => setServiceStatus(s.id, "paused")}>
                            Pause
                          </button>
                        )}
                        {s.status !== "rejected" && (
                          <button type="button" className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => setServiceStatus(s.id, "rejected")}>
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {db.services.length === 0 && <p className="p-5 text-sm text-slate-500">No services yet.</p>}
        </div>
      )}

      {/* ---------------- Reviews ---------------- */}
      {tab === "reviews" && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-slate-500">
            Pending reviews appear first. Publishing or hiding a review updates the seller/service rating immediately.
          </p>
          {sortedReviews.map((r) => {
            const targetName =
              r.targetType === "seller"
                ? userById(r.targetId)?.name ?? "Seller"
                : serviceById(r.targetId)?.title ?? "Service";
            return (
              <div key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-amber-500">{stars(r.rating)}</span>
                      <span className="font-bold text-slate-900">{r.title}</span>
                      {r.sample && <span className="badge bg-slate-100 text-slate-600">Sample</span>}
                      <span className={`badge ${r.status === "published" ? "bg-emerald-100 text-emerald-800" : r.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}>
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{r.text}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {r.authorName} → {r.targetType === "seller" ? "Seller" : "Service"}: {targetName} · {formatDate(r.createdAt)}
                      {r.tags.length > 0 && ` · ${r.tags.join(", ")}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {r.status !== "published" && (
                      <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => moderateReview(r.id, "published")}>
                        Publish
                      </button>
                    )}
                    {r.status !== "hidden" && (
                      <button type="button" className="btn-danger !px-3 !py-1.5 !text-xs" onClick={() => moderateReview(r.id, "hidden")}>
                        Hide
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {db.reviews.length === 0 && <div className="card p-5 text-sm text-slate-500">No reviews yet.</div>}
        </div>
      )}

      {/* ---------------- Promotions ---------------- */}
      {tab === "promotions" && (
        <div className="mt-6 space-y-6">
          <div className="card p-6">
            <h2 className="font-extrabold text-slate-900">Grant a promotion (free)</h2>
            <p className="mt-1 text-sm text-slate-500">Granted promotions apply immediately and do not charge the seller.</p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div className="min-w-[240px] flex-1">
                <label className="label" htmlFor="grant-listing">Listing</label>
                <ThemedSelect
                  id="grant-listing"
                  className="input"
                  value={grantListingId}
                  onChange={(e) => setGrantListingId(e.target.value)}
                >
                  <option value="">Choose a listing…</option>
                  {db.listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.channelName} — {userById(l.sellerId)?.name ?? "Seller"}
                    </option>
                  ))}
                </ThemedSelect>
              </div>
              <div className="w-64">
                <label className="label" htmlFor="grant-type">Promotion</label>
                <ThemedSelect
                  id="grant-type"
                  className="input"
                  value={grantType}
                  onChange={(e) => setGrantType(e.target.value as PromotionType)}
                >
                  {PROMOTION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PROMOTION_CATALOG[t].label} (${PROMOTION_CATALOG[t].price}{PROMOTION_CATALOG[t].days > 0 ? ` / ${PROMOTION_CATALOG[t].days}d` : ""})
                    </option>
                  ))}
                </ThemedSelect>
              </div>
              <button
                type="button"
                className="btn-primary"
                disabled={!grantListingId}
                onClick={() => {
                  grantPromotion(grantListingId, grantType);
                  setGrantListingId("");
                }}
              >
                Grant promotion
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">{PROMOTION_CATALOG[grantType].blurb}</p>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Listing</th>
                  <th className="px-4 py-3 font-semibold">Promotion</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Source</th>
                  <th className="px-4 py-3 font-semibold">Window</th>
                  <th className="px-4 py-3 font-semibold">State</th>
                </tr>
              </thead>
              <tbody>
                {db.promotions.map((p) => {
                  const listing = listingById(p.listingId);
                  const active = p.endsAt !== null && new Date(p.endsAt).getTime() > Date.now();
                  return (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{listing?.channelName ?? "Listing"}</div>
                        <div className="text-xs text-slate-500">{userById(p.userId)?.name ?? ""}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{PROMOTION_CATALOG[p.type].label}</td>
                      <td className="px-4 py-3 text-slate-700">{p.price === 0 ? "Free" : formatUsd(p.price)}</td>
                      <td className="px-4 py-3">
                        <span className={`badge ${p.grantedBy === "admin" ? "bg-violet-100 text-violet-800" : "bg-slate-100 text-slate-700"}`}>
                          {p.grantedBy === "admin" ? "Admin grant" : "Purchase"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatDate(p.startsAt)}{p.endsAt ? ` → ${formatDate(p.endsAt)}` : " (one-time)"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"}`}>
                          {p.endsAt === null ? "Applied" : active ? "Active" : "Expired"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {db.promotions.length === 0 && <p className="p-5 text-sm text-slate-500">No promotions yet.</p>}
          </div>
        </div>
      )}

      {/* ---------------- Due diligence ---------------- */}
      {tab === "diligence" && (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-slate-500">
            Completing a report marks the listing Verified. Rejecting a paid request refunds the requester&apos;s balance.
          </p>
          {db.dueDiligenceRequests.map((r) => {
            const listing = listingById(r.listingId);
            const requester = userById(r.requesterId);
            const open = r.status === "requested" || r.status === "in_progress";
            return (
              <div key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{listing?.channelName ?? "Listing"}</span>
                      <span className={`badge ${r.status === "completed" ? "bg-emerald-100 text-emerald-800" : r.status === "rejected" ? "bg-red-100 text-red-800" : r.status === "in_progress" ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-800"}`}>
                        {r.status.replace("_", " ")}
                      </span>
                      {r.free ? (
                        <span className="badge bg-slate-100 text-slate-600">Free (monetized $500+)</span>
                      ) : (
                        <span className="badge bg-slate-100 text-slate-600">{formatUsd(r.price)}</span>
                      )}
                      {r.riskLevel && (
                        <span className={`badge ${r.riskLevel === "low" ? "bg-emerald-100 text-emerald-800" : r.riskLevel === "medium" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"}`}>
                          {r.riskLevel} risk
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      Requested by {requester?.name ?? "Unknown"} · {formatDate(r.createdAt)}
                      {listing && ` · ${formatSubs(listing.subscribers)} subs · ${formatUsd(listing.price)}`}
                    </p>
                    {r.summary && <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{r.summary}</p>}
                  </div>
                </div>
                {open && (
                  <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                    <div className="w-40">
                      <label className="label" htmlFor={`dd-risk-${r.id}`}>Risk level</label>
                      <ThemedSelect
                        id={`dd-risk-${r.id}`}
                        className="input"
                        value={ddRisk[r.id] ?? "low"}
                        onChange={(e) => setDdRisk((m) => ({ ...m, [r.id]: e.target.value as RiskLevel }))}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </ThemedSelect>
                    </div>
                    <div className="min-w-[260px] flex-1">
                      <label className="label" htmlFor={`dd-summary-${r.id}`}>Report summary</label>
                      <input
                        id={`dd-summary-${r.id}`}
                        className="input"
                        placeholder="What the checks found…"
                        value={ddSummary[r.id] ?? ""}
                        onChange={(e) => setDdSummary((m) => ({ ...m, [r.id]: e.target.value }))}
                      />
                    </div>
                    <div className="flex gap-2">
                      {r.status === "requested" && (
                        <button type="button" className="btn-secondary" onClick={() => decideDueDiligence(r.id, "in_progress")}>
                          Start review
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() =>
                          decideDueDiligence(r.id, "completed", {
                            riskLevel: ddRisk[r.id] ?? "low",
                            summary: ddSummary[r.id]?.trim() || "Checks completed: analytics, revenue and ownership history reviewed.",
                          })
                        }
                      >
                        Complete &amp; verify
                      </button>
                      <button type="button" className="btn-danger" onClick={() => decideDueDiligence(r.id, "rejected")}>
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {db.dueDiligenceRequests.length === 0 && <div className="card p-5 text-sm text-slate-500">No due-diligence requests yet.</div>}
        </div>
      )}

      {/* ---------------- Users ---------------- */}
      {tab === "users" && (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Rating</th>
                <th className="px-4 py-3 font-semibold">KYC status</th>
                <th className="px-4 py-3 font-semibold">Balance</th>
                <th className="px-4 py-3 font-semibold">Grant balance</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
              </tr>
            </thead>
            <tbody>
              {db.users.map((u) => (
                <tr key={u.id} className="border-b border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">@{u.username} · {u.country}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${u.role === "admin" ? "bg-violet-100 text-violet-800" : "bg-slate-100 text-slate-700"}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {u.reviewCount > 0 ? (
                      <>
                        <span className="text-amber-500">{stars(u.rating)}</span> {u.rating.toFixed(1)} ({u.reviewCount})
                        <div className="text-xs text-slate-500">Score {u.ratingScore}/100 · {u.dealsClosed} deals</div>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${kycBadge(u.kycStatus)}`}>{u.kycStatus.replace("_", " ")}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{formatUsd(u.balance)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <input
                        className="input !w-24 !py-1.5"
                        type="number"
                        min="0"
                        placeholder="USD"
                        aria-label={`Grant amount for ${u.name}`}
                        value={balanceInputs[u.id] ?? ""}
                        onChange={(e) => setBalanceInputs((m) => ({ ...m, [u.id]: e.target.value }))}
                      />
                      <button
                        type="button"
                        className="btn-secondary !px-3 !py-1.5 !text-xs"
                        disabled={!(Number(balanceInputs[u.id]) > 0)}
                        onClick={() => {
                          grantBalance(u.id, Number(balanceInputs[u.id]));
                          setBalanceInputs((m) => ({ ...m, [u.id]: "" }));
                        }}
                      >
                        Grant
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatDate(u.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------------- Chats ---------------- */}
      {tab === "chats" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <div className="card p-4">
              <h2 className="text-sm font-bold text-slate-900">
                Support chats
                {supportUnreadTotal > 0 && (
                  <span className="ml-2 rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">
                    {supportUnreadTotal} unread
                  </span>
                )}
              </h2>
              {supportThreads.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No customer support messages yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {supportThreads.map((thread) => (
                    <button
                      key={thread.threadId}
                      type="button"
                      onClick={() => {
                        setChatSupportThreadId(thread.threadId);
                        setChatView("support");
                        markSupportThreadRead(thread.threadId);
                      }}
                      className={`w-full rounded-xl border px-3 py-3 text-left ${
                        selectedSupportThread?.threadId === thread.threadId
                          ? "border-brand-blue bg-blue-50"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <AvatarCircle
                          name={thread.customer?.name ?? "Customer"}
                          seed={thread.customer?.avatarSeed ?? thread.customerId}
                          className="h-9 w-9 shrink-0 text-xs"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-bold text-slate-900">
                              {thread.customer?.name ?? "Customer"}
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              {thread.messages[0] ? formatDateTime(thread.messages[0].at) : ""}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {thread.messages[0]?.senderId === "support-agent" ? "You: " : ""}
                            {thread.messages[0]?.text ?? ""}
                          </span>
                        </span>
                        {thread.unread > 0 && (
                          <span className="shrink-0 rounded-full bg-brand-gradient px-2 py-0.5 text-[11px] font-bold text-white">
                            {thread.unread}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-4">
              <label className="label" htmlFor="chat-deal">Choose a deal</label>
              <ThemedSelect
                id="chat-deal"
                className="input"
                value={selectedChatDeal?.id ?? ""}
                onChange={(e) => {
                  setChatDealId(e.target.value);
                  setChatView("deal");
                }}
              >
                {db.deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {dealSubjectName(db, d)} — {dealStatusLabels[d.status]}
                  </option>
                ))}
              </ThemedSelect>
              {selectedChatDeal && (
                <div className="mt-4 space-y-1 text-sm text-slate-600">
                  <div><span className="font-semibold text-slate-900">Buyer:</span> {userById(selectedChatDeal.buyerId)?.name ?? "Unknown"}</div>
                  <div><span className="font-semibold text-slate-900">Seller:</span> {userById(selectedChatDeal.sellerId)?.name ?? "Unknown"}</div>
                  <div><span className="font-semibold text-slate-900">Type:</span> {dealTypeLabels[selectedChatDeal.type]}</div>
                  <div><span className="font-semibold text-slate-900">Price:</span> {formatUsd(selectedChatDeal.price)} (fee {formatUsd(selectedChatDeal.fee)}, paid by {selectedChatDeal.feePayer})</div>
                  <Link href={`/deals/${selectedChatDeal.id}`} className="inline-block pt-2 font-semibold text-brand-blue hover:underline">
                    Open full deal →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {chatView === "support" && selectedSupportThread ? (
            <div className="card flex min-h-[420px] flex-col p-5">
              <div>
                <h2 className="font-bold text-slate-900">Support: {selectedSupportThread.customer?.name ?? "Customer"}</h2>
                <p className="mt-1 text-xs text-slate-500">{selectedSupportThread.customer?.email ?? "Customer account"}</p>
              </div>
              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {[...selectedSupportThread.messages].reverse().map((m) => {
                  const sender = m.senderId === "support-agent" ? "ChaneelSwap Support" : (userById(m.senderId)?.name ?? "Customer");
                  const isCustomer = m.senderId !== "support-agent";
                  return (
                    <div key={m.id} className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${isCustomer ? "bg-slate-100 text-slate-800" : "bg-brand-gradient text-white"}`}>
                        <div className={`text-[11px] font-bold ${isCustomer ? "text-slate-500" : "text-white/80"}`}>{sender} · {formatDateTime(m.at)}</div>
                        <div className="mt-0.5 whitespace-pre-wrap">{m.text}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = supportReplyDraft.trim();
                  if (!text || !selectedSupportThread) return;
                  replySupportMessage(selectedSupportThread.threadId, text);
                  setSupportReplyDraft("");
                }}
              >
                <input
                  className="input"
                  value={supportReplyDraft}
                  onChange={(e) => setSupportReplyDraft(e.target.value)}
                  placeholder="Reply to customer…"
                />
                <button type="submit" disabled={!supportReplyDraft.trim()} className="btn-primary shrink-0">Send</button>
              </form>
            </div>
          ) : (
            <div className="card flex min-h-[420px] flex-col p-5">
              <h2 className="font-bold text-slate-900">
                {selectedChatDeal ? dealSubjectName(db, selectedChatDeal) : "Deal chat"}
              </h2>
              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {chatMessages.length === 0 ? (
                  <p className="text-sm text-slate-500">No messages in this deal yet.</p>
                ) : (
                  chatMessages.map((m) => {
                    const sender = userById(m.senderId);
                    const isBuyer = selectedChatDeal?.buyerId === m.senderId;
                    return (
                      <div key={m.id} className={`flex ${isBuyer ? "justify-start" : "justify-end"}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${isBuyer ? "bg-slate-100 text-slate-800" : "bg-brand-gradient text-white"}`}>
                          <div className={`text-[11px] font-bold ${isBuyer ? "text-slate-500" : "text-white/80"}`}>
                            {sender?.name ?? "Unknown"} · {isBuyer ? "Buyer" : "Seller"} · {formatDateTime(m.at)}
                          </div>
                          <div className="mt-0.5 whitespace-pre-wrap">{m.text}</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- Settings ---------------- */}
      {tab === "settings" && (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="card p-6">
            <h2 className="text-lg font-extrabold text-slate-900">Site settings</h2>

            <h3 className="mt-6 font-bold text-slate-900">Escrow fee tiers</h3>
            <p className="mt-1 text-sm text-slate-500">
              Amount-based tiers — bigger deals pay a lower percentage. The buyer pays the fee on
              top of the price; sellers pay nothing. The fee is never below the minimum.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              {[...settingsDraft.feeTiers].sort((a, b) => a.over - b.over).map((t) => (
                <div key={t.over}>
                  <label className="label" htmlFor={`rate-${t.over}`}>{feeTierBandLabel(t)} fee %</label>
                  <input
                    id={`rate-${t.over}`}
                    className="input"
                    type="number"
                    min="0"
                    step="0.1"
                    value={t.percent}
                    onChange={(e) => updateTierPercent(t.over, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 w-48">
              <label className="label" htmlFor="min-fee">Minimum fee (USD)</label>
              <input
                id="min-fee"
                className="input"
                type="number"
                min="0"
                step="1"
                value={settingsDraft.minFee}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setSettingsDraft((s) => ({ ...s, minFee: Number.isNaN(v) ? 0 : v }));
                  setSettingsSaved(false);
                }}
              />
            </div>

            <h3 className="mt-8 font-bold text-slate-900">Who pays the fee</h3>
            <p className="mt-1 text-sm text-slate-500">
              The buyer always pays the escrow fee on top of the price. Listing and selling are
              free — the seller receives the full listed price.
            </p>

            <div className="mt-8">
              <label className="label" htmlFor="announcement">Announcement banner</label>
              <input
                id="announcement"
                className="input"
                value={settingsDraft.announcement}
                onChange={(e) => {
                  setSettingsDraft((s) => ({ ...s, announcement: e.target.value }));
                  setSettingsSaved(false);
                }}
                placeholder="e.g. New channels added every week — all deals escrow-protected."
              />
              <p className="mt-1 text-xs text-slate-500">Shown across the site. Leave empty to hide it.</p>
            </div>

            <div className="mt-5">
              <label className="label" htmlFor="support-email">Support email</label>
              <input
                id="support-email"
                className="input"
                type="email"
                value={settingsDraft.supportEmail}
                onChange={(e) => {
                  setSettingsDraft((s) => ({ ...s, supportEmail: e.target.value }));
                  setSettingsSaved(false);
                }}
              />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" className="btn-primary" onClick={saveSettings}>
                Save settings
              </button>
              {settingsSaved && <span className="text-sm font-semibold text-emerald-700">✓ Settings saved — live across the site.</span>}
            </div>

          </div>

          <div className="card h-fit p-6">
            <h2 className="font-extrabold text-slate-900">Live fee preview</h2>
            <p className="mt-1 text-sm text-slate-500">Try a deal against the settings above (before saving).</p>
            <label className="label mt-4" htmlFor="preview-price">Deal price (USD)</label>
            <input
              id="preview-price"
              className="input"
              type="number"
              min="0"
              value={previewPrice}
              onChange={(e) => setPreviewPrice(e.target.value)}
            />
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Fee ({preview.rate}%)</dt><dd className="font-bold text-slate-900">{formatUsd(preview.fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Paid by</dt><dd className="font-bold capitalize text-slate-900">{preview.payer}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Buyer fee</dt><dd className="font-bold text-slate-900">{formatUsd(preview.buyerFee)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Seller fee</dt><dd className="font-bold text-slate-900">{formatUsd(preview.sellerFee)}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><dt className="text-slate-500">Buyer total</dt><dd className="font-extrabold text-brand-blue">{formatUsd(preview.buyerTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Seller receives</dt><dd className="font-extrabold text-emerald-700">{formatUsd(preview.sellerReceives)}</dd></div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Existing deals keep the fee they were created with — new settings only affect new deals.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
