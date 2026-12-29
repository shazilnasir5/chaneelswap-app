"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ChannelCard from "@/components/ChannelCard";
import {
  profileBadgesFor,
  sellerBadgeContext,
  sortListings,
  type SellerSalesStats,
} from "@/lib/config";
import { fetchSellerBadgeStats } from "@/lib/db/badgeStats";
import {
  Breadcrumb,
  Stars,
  fmtDate,
  sellerRating,
  sellerSlug,
  slugify,
} from "../../buy/ui";
import { getServiceList } from "../../services/data";
import { ServiceCard } from "../../services/card";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import ThemedSelect from "../../../components/ThemedSelect";

type Tab = "channels" | "services";
type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "subs";
type Monetization = "all" | "monetized" | "non-monetized";

interface ListingFilters {
  category: string;
  minPrice: string;
  maxPrice: string;
  sort: SortKey;
  monetization: Monetization;
}

const EMPTY_FILTERS: ListingFilters = {
  category: "all",
  minPrice: "",
  maxPrice: "",
  sort: "featured",
  monetization: "all",
};

function timeAgo(iso?: string): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return mins <= 1 ? "just now" : `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "1 day ago" : `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "1 month ago" : `${months} months ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

/** Bigger profile stars, like the reference profile header. */
function ProfileStars({ value }: { value: number }) {
  const full = Math.round(Math.max(0, Math.min(5, value)));
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          viewBox="0 0 20 20"
          className={`h-6 w-6 ${i <= full ? "star" : "text-app-muted/50"}`}
          fill="currentColor"
          aria-hidden
        >
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

function SlidersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  );
}

export default function SellerProfilePage({ params }: { params: { name: string } }) {
  const store = useStore();
  const { db, reviewsFor, user, createDeal } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("channels");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [salesStats, setSalesStats] = useState<Map<string, SellerSalesStats>>(new Map());
  const [draft, setDraft] = useState<ListingFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<ListingFilters>(EMPTY_FILTERS);

  useEffect(() => {
    let cancelled = false;
    fetchSellerBadgeStats().then((stats) => {
      if (!cancelled && stats.size > 0) setSalesStats(stats);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const seller = useMemo(() => {
    const target = slugify(decodeURIComponent(params.name));
    return (
      db.users.find((u) => u.username === decodeURIComponent(params.name)) ??
      db.users.find((u) => sellerSlug(u) === target || slugify(u.name) === target || u.id === params.name)
    );
  }, [db.users, params.name]);

  const liveListings = useMemo(
    () => (seller ? db.listings.filter((l) => l.sellerId === seller.id && l.status === "live") : []),
    [db.listings, seller]
  );

  const allServices = useMemo(
    () => (seller ? getServiceList(db).filter((s) => s.sellerId === seller.id) : []),
    [db, seller]
  );

  const categories = useMemo(() => {
    const source = tab === "channels" ? liveListings.map((l) => l.niche) : allServices.map((s) => s.category);
    return Array.from(new Set(source.filter(Boolean))).sort((a, b) => a.localeCompare(b));
  }, [tab, liveListings, allServices]);

  const listings = useMemo(() => {
    let rows = liveListings;
    if (query) rows = rows.filter((l) => l.channelName.toLowerCase().includes(query.toLowerCase()));
    if (applied.category !== "all") rows = rows.filter((l) => l.niche === applied.category);
    if (applied.monetization === "monetized") rows = rows.filter((l) => l.monetized);
    if (applied.monetization === "non-monetized") rows = rows.filter((l) => !l.monetized);
    const min = parseFloat(applied.minPrice);
    const max = parseFloat(applied.maxPrice);
    if (Number.isFinite(min)) rows = rows.filter((l) => l.price >= min);
    if (Number.isFinite(max)) rows = rows.filter((l) => l.price <= max);
    switch (applied.sort) {
      case "price-asc": rows = [...rows].sort((a, b) => a.price - b.price); break;
      case "price-desc": rows = [...rows].sort((a, b) => b.price - a.price); break;
      case "subs": rows = [...rows].sort((a, b) => b.subscribers - a.subscribers); break;
      case "newest": rows = [...rows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)); break;
      default: rows = sortListings(rows);
    }
    return rows;
  }, [liveListings, query, applied]);

  const services = useMemo(() => {
    let rows = allServices;
    if (query) rows = rows.filter((s) => s.title.toLowerCase().includes(query.toLowerCase()));
    if (applied.category !== "all") rows = rows.filter((s) => s.category === applied.category);
    const min = parseFloat(applied.minPrice);
    const max = parseFloat(applied.maxPrice);
    if (Number.isFinite(min)) rows = rows.filter((s) => s.price >= min);
    if (Number.isFinite(max)) rows = rows.filter((s) => s.price <= max);
    switch (applied.sort) {
      case "price-asc": rows = [...rows].sort((a, b) => a.price - b.price); break;
      case "price-desc": rows = [...rows].sort((a, b) => b.price - a.price); break;
      case "newest": rows = [...rows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)); break;
      default: break;
    }
    return rows;
  }, [allServices, query, applied]);

  const reviews = useMemo(() => (seller ? reviewsFor("seller", seller.id) : []), [seller, db.reviews]);

  if (!seller) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Seller not found</h1>
          <p className="mt-2 text-sm text-app-muted">This profile may have been removed or the link is incorrect.</p>
          <Link href="/seller-rating" className="btn-primary mt-5">View top sellers</Link>
        </div>
      </div>
    );
  }

  const rating = sellerRating(db, seller);
  // Earned badges only, in reference order. Safe Deposit is the
  // KYC check already shown beside the name, so it is not repeated.
  const badges = profileBadgesFor(seller, sellerBadgeContext(db, seller, salesStats)).filter(
    (b) => b.unlocked && b.id !== "safe_deposit"
  );
  const lastSeen = seller.online ? "Online" : timeAgo(seller.lastActive);
  const filtersActive =
    applied.category !== "all" ||
    applied.minPrice !== "" ||
    applied.maxPrice !== "" ||
    applied.sort !== "featured" ||
    applied.monetization !== "all";

  function handleTextUser() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (user.id === seller!.id) {
      toast("This is your own profile", "info");
      return;
    }
    const first = liveListings[0];
    if (!first) {
      toast("This seller has no live listings to start a deal from.", "info");
      return;
    }
    const existing = db.deals.find(
      (d) => d.listingId === first.id && d.buyerId === user.id && !["completed", "cancelled", "refunded"].includes(d.status)
    );
    if (existing) {
      router.push(`/chats/${existing.id}`);
      return;
    }
    const deal = createDeal(first.id, { type: "standard" });
    if (deal) router.push(`/chats/${deal.id}`);
    else toast("Could not open the deal chat. Please try again.", "error");
  }

  function switchTab(next: Tab) {
    setTab(next);
    setQuery("");
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }

  const tabButton = (key: Tab, label: string, count: number) => (
    <button
      key={key}
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => switchTab(key)}
      className={`inline-flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[15px] transition ${
        tab === key
          ? "border-[var(--selected-border)] bg-[var(--selected-bg)] font-bold text-app-text"
          : "border-app-border bg-app-surface font-medium text-app-muted hover:border-app-accent hover:text-app-text"
      }`}
    >
      {label}
      <span
        className={`inline-flex min-w-[28px] items-center justify-center rounded-full px-2 py-0.5 text-sm font-bold ${
          tab === key ? "bg-[#2952FF] text-white" : "bg-app-secondaryBg text-app-accentText"
        }`}
      >
        {count}
      </span>
    </button>
  );

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-14 pt-5 sm:px-6 dv:pt-7">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: seller.name }]} />

      <div className="mt-8 flex flex-col dv:mt-10 dv:grid dv:grid-cols-[minmax(340px,420px)_minmax(0,1fr)] dv:gap-x-[35px] xl:grid-cols-[460px_minmax(0,1fr)]">
        {/* ---------- Left: profile ---------- */}
        <section className="order-1 dv:col-start-1 dv:row-start-1" aria-label="Seller profile">
          <div className="flex items-center gap-4 dv:block">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-gradient text-3xl font-extrabold text-white sm:h-24 sm:w-24 sm:text-4xl dv:h-40 dv:w-40 dv:text-6xl">
              {seller.avatarUrl ? (
                <img src={seller.avatarUrl} alt={`${seller.name} profile`} className="h-full w-full object-cover" />
              ) : (
                seller.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 dv:mt-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-[24px] font-bold leading-tight tracking-tight text-app-text dv:text-[28px]">
                  {seller.name}
                </h1>
                {seller.kycStatus === "approved" && <VerifiedSeal className="h-6 w-6" label="ID verified" />}
                {lastSeen && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-[15px] font-medium ${
                      seller.online ? "font-semibold text-green-500" : "text-app-muted"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${seller.online ? "bg-green-500" : "bg-app-muted/60"}`} />
                    {lastSeen}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <ProfileStars value={rating.score} />
                <span className="text-[17px] font-semibold text-[#fe9a00]">{rating.score.toFixed(1)}</span>
                <span className="text-[15px] text-app-muted">({rating.count})</span>
              </div>
            </div>
          </div>

          {badges.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              {badges.map((b) => (
                <span
                  key={b.id}
                  title={b.hint}
                  className="rounded-lg bg-app-secondaryBg px-3.5 py-2 text-[15px] font-semibold text-app-accentText"
                >
                  {b.label}
                </span>
              ))}
            </div>
          )}

          {seller.description && (
            <div className="card mt-5 p-5">
              <p className="whitespace-pre-line text-[15px] leading-7 text-app-text/90">{seller.description}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleTextUser}
            className="btn-primary mt-6 h-11 w-full !rounded-xl !text-[15px]"
          >
            Text User
          </button>
        </section>

        {/* ---------- Right: listings ---------- */}
        <section className="order-2 mt-10 min-w-0 dv:col-start-2 dv:row-span-2 dv:row-start-1 dv:mt-0" aria-label="Seller listings">
          <h2 className="text-[28px] font-bold tracking-tight text-app-text">My Listing</h2>

          <div className="mt-4 flex flex-wrap items-center gap-2.5" role="tablist" aria-label="Seller content">
            {tabButton("channels", "Channels", liveListings.length)}
            {tabButton("services", "Services", allServices.length)}
            <input
              className="input order-3 min-w-[180px] flex-1 !rounded-xl !py-2.5 dv:order-none"
              placeholder="Search listing"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search listings"
            />
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className="btn-secondary order-4 !rounded-xl !py-2.5 !text-[15px] dv:order-none"
            >
              <SlidersIcon />
              Filters
            </button>
          </div>

          {filtersOpen && (
            <div className="card mt-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <label className="block">
                  <span className="label">Category</span>
                  <ThemedSelect
                    className="input cursor-pointer"
                    value={draft.category}
                    onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                    aria-label="Category"
                  >
                    <option value="all">All categories</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </ThemedSelect>
                </label>
                <label className="block">
                  <span className="label">Min price</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    inputMode="decimal"
                    placeholder="0"
                    value={draft.minPrice}
                    onChange={(e) => setDraft((d) => ({ ...d, minPrice: e.target.value }))}
                    aria-label="Minimum price"
                  />
                </label>
                <label className="block">
                  <span className="label">Max price</span>
                  <input
                    className="input"
                    type="number"
                    min="0"
                    inputMode="decimal"
                    placeholder="Any"
                    value={draft.maxPrice}
                    onChange={(e) => setDraft((d) => ({ ...d, maxPrice: e.target.value }))}
                    aria-label="Maximum price"
                  />
                </label>
                <label className="block">
                  <span className="label">Sort by</span>
                  <ThemedSelect
                    className="input cursor-pointer"
                    value={draft.sort}
                    onChange={(e) => setDraft((d) => ({ ...d, sort: e.target.value as SortKey }))}
                    aria-label="Sort by"
                  >
                    <option value="featured">Featured</option>
                    <option value="newest">Newest first</option>
                    <option value="price-asc">Price: low to high</option>
                    <option value="price-desc">Price: high to low</option>
                    {tab === "channels" && <option value="subs">Most subscribers</option>}
                  </ThemedSelect>
                </label>
                {tab === "channels" && (
                  <label className="block">
                    <span className="label">Monetization</span>
                    <ThemedSelect
                      className="input cursor-pointer"
                      value={draft.monetization}
                      onChange={(e) => setDraft((d) => ({ ...d, monetization: e.target.value as Monetization }))}
                      aria-label="Monetization"
                    >
                      <option value="all">All</option>
                      <option value="monetized">Monetized</option>
                      <option value="non-monetized">Non-monetized</option>
                    </ThemedSelect>
                  </label>
                )}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn-primary !rounded-xl !px-8 !py-3"
                  onClick={() => {
                    setApplied(draft);
                    setFiltersOpen(false);
                  }}
                >
                  Apply Filters
                </button>
                {filtersActive && (
                  <button
                    type="button"
                    className="text-sm font-semibold text-app-accentText hover:underline"
                    onClick={() => {
                      setDraft(EMPTY_FILTERS);
                      setApplied(EMPTY_FILTERS);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="mt-6">
            {tab === "channels" ? (
              listings.length === 0 ? (
                <p className="text-[15px] text-app-muted">No listings found.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
                  {listings.map((l) => (
                    <ChannelCard key={l.id} listing={l} />
                  ))}
                </div>
              )
            ) : services.length === 0 ? (
              <p className="text-[15px] text-app-muted">No listings found.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
                {services.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ---------- Left below profile (desktop) / after listings (mobile): reviews ---------- */}
        <section className="order-3 mt-10 dv:col-start-1 dv:row-start-2 dv:mt-10" aria-label="Seller reviews">
          <div className="flex flex-wrap items-center gap-2">
            <Stars value={rating.score} />
            <span className="font-semibold text-[#fe9a00]">{rating.score.toFixed(1)}</span>
            <span className="text-[15px] text-app-muted">
              {rating.count} review{rating.count === 1 ? "" : "s"}
            </span>
          </div>

          {reviews.length === 0 ? (
            <p className="mt-3 text-[15px] text-app-muted">No reviews yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {reviews.map((r) => {
                const deal = r.dealId ? db.deals.find((d) => d.id === r.dealId) : undefined;
                const dealListing = deal?.listingId
                  ? db.listings.find((l) => l.id === deal.listingId)
                  : undefined;
                return (
                  <article key={r.id} className="card p-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white">
                        {r.authorName.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 truncate font-semibold text-app-text">{r.authorName}</span>
                      <span className="ml-auto shrink-0 text-xs text-app-muted">{fmtDate(r.createdAt)}</span>
                    </div>
                    <div className="mt-2.5">
                      <Stars value={r.rating} />
                    </div>
                    {r.title && <h3 className="mt-2 font-semibold text-app-text">{r.title}</h3>}
                    {r.text && <p className="mt-1.5 text-[15px] leading-7 text-app-text/90">{r.text}</p>}
                    {deal && (
                      <p className="mt-2.5 text-sm text-app-muted">
                        {dealListing?.channelName ?? "Completed deal"} · ${deal.price}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
