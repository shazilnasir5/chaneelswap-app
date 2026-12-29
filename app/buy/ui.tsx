"use client";

// Shared UI helpers for the Worker C pages, wired to the real data layer:
// store favourites/reviews, config fee/promotion helpers, ChannelCard and
// ChannelArt components.

import React, { useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ChannelCard from "@/components/ChannelCard";
import ChannelArt from "@/components/ChannelArt";
import {
  badgeLabel,
  formatResponseTime,
  hasGoodPrice,
  isPinned,
  isRecommended as configIsRecommended,
} from "@/lib/config";
import type { Listing, Review, User } from "@/lib/types";
import type { ListingFilters } from "@/components/FiltersBar";

export type ListingX = Listing;
export type UserX = User;

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US");
}

export function fmtCompact(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(Math.round(n));
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function slugify(s: string): string {
  return (s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function sellerSlug(u: User | undefined | null): string {
  if (!u) return "";
  return u.username || slugify(u.name);
}

export function sellerHref(u: User | undefined | null): string {
  return `/user/${sellerSlug(u)}`;
}

export { formatResponseTime };

/* ------------------------------------------------------------------ */
/* Data helpers (real shapes)                                          */
/* ------------------------------------------------------------------ */

export function publishedReviews(db: { reviews: Review[] }): Review[] {
  return db.reviews.filter((r) => r.status === "published");
}

export function sellerRating(
  db: { reviews: Review[] },
  seller: User | undefined | null
): { score: number; count: number } {
  if (!seller) return { score: 0, count: 0 };
  const revs = db.reviews.filter(
    (r) => r.targetType === "seller" && r.targetId === seller.id && r.status === "published"
  );
  if (revs.length > 0) {
    const avg = revs.reduce((a, r) => a + r.rating, 0) / revs.length;
    return { score: Math.round(avg * 10) / 10, count: revs.length };
  }
  return { score: seller.rating, count: seller.reviewCount };
}

const BADGE_CLASSES: Record<string, string> = {
  premium: "chip-yellow",
  top_seller: "chip-yellow",
  verified_seller: "badge-instant",
  trusted: "chip-green",
  fast_responder: "tag-niche",
  service_pro: "tag-niche",
  rising_star: "tag-niche",
  veteran: "tag-niche",
};

export function sellerBadges(seller: User | undefined | null): { label: string; cls: string }[] {
  if (!seller) return [];
  const out: { label: string; cls: string }[] = [];
  if (seller.kycStatus === "approved") out.push({ label: "ID Verified", cls: "chip-green" });
  for (const id of seller.badges) {
    out.push({ label: badgeLabel(id), cls: BADGE_CLASSES[id] ?? "tag-niche" });
  }
  return out.slice(0, 4);
}

export function listingAgeYears(l: Listing): number {
  const d = new Date(l.creationDate);
  if (Number.isNaN(d.getTime())) return Math.max(0, new Date().getFullYear() - l.creationYear);
  return Math.max(0, (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
}

export function isInstant(l: Listing): boolean {
  return l.instant;
}
export function isRecommended(l: Listing): boolean {
  return configIsRecommended(l) || l.featured;
}
export function isVerifiedListing(l: Listing): boolean {
  return l.verified;
}
export { isPinned, hasGoodPrice };

/* ------------------------------------------------------------------ */
/* Small components                                                    */
/* ------------------------------------------------------------------ */

export function Stars({ value, className = "text-sm" }: { value: number; className?: string }) {
  const full = Math.round(Math.max(0, Math.min(5, value)));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`h-4 w-4 ${i <= full ? "star" : "text-app-border"}`} fill="currentColor" aria-hidden>
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
    </span>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-app-muted">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>/</span>}
          {it.href ? (
            <Link href={it.href} className="text-app-muted hover:text-app-text hover:underline">
              {it.label}
            </Link>
          ) : (
            <span className="font-medium text-app-text">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export interface FaqItem {
  q: string;
  a: React.ReactNode;
}

export function FaqList({ items, idPrefix = "faq", copyLinks = false }: { items: FaqItem[]; idPrefix?: string; copyLinks?: boolean }) {
  const [open, setOpen] = useState<number | null>(0);
  const toast = useToast();
  return (
    <div className="space-y-3">
      {items.map((it, i) => {
        const isOpen = open === i;
        const anchor = `${idPrefix}-${i + 1}`;
        return (
          <div key={i} id={anchor} className={`card overflow-hidden ${isOpen ? "faq-open" : ""}`}>
            <div className="flex items-center gap-2 pr-3">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                className="flex flex-1 items-center justify-between gap-3 px-5 py-4 text-left"
              >
                <span className="faq-q text-[15px] font-semibold text-app-text">{it.q}</span>
                <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                </svg>
              </button>
              {copyLinks && (
                <button
                  type="button"
                  aria-label="Copy link to this question"
                  title="Copy link"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#${anchor}`);
                      toast("Link copied", "success");
                    } catch {
                      toast("Could not copy the link", "error");
                    }
                  }}
                  className="shrink-0 rounded-lg p-2 text-app-muted transition hover:bg-app-secondaryBg hover:text-app-accentText"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                  </svg>
                </button>
              )}
            </div>
            {isOpen && <div className="px-5 pb-5 text-sm leading-6 opacity-90">{it.a}</div>}
          </div>
        );
      })}
    </div>
  );
}

export function HeartButton({ id, kind = "listing", className = "h-11 w-11" }: { id: string; kind?: "listing" | "service"; className?: string }) {
  const store = useStore();
  const { user, toggleFavourite, isFavourite } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const active = optimistic ?? isFavourite(kind, id);
  return (
    <button
      type="button"
      aria-label={active ? "Remove from favourites" : "Add to favourites"}
      aria-pressed={active}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const result = toggleFavourite(kind, id);
        if (result === null || !user) {
          toast("User not logged in", "error");
          openAuth("signin");
          return;
        }
        setOptimistic(result);
        toast(result ? "Saved to your favourites" : "Removed from favourites", "success");
      }}
      className={`heart-btn ${active ? "active" : ""} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
      </svg>
    </button>
  );
}

/* Generated artwork — delegates to the shared ChannelArt component. */
export function CoverArt({ seed, title = "", className = "h-full w-full" }: { seed: string; niche?: string; title?: string; className?: string }) {
  return <ChannelArt seed={seed} title={title || seed} className={className} />;
}

/* ------------------------------------------------------------------ */
/* Listing grid (shared ChannelCard)                                   */
/* ------------------------------------------------------------------ */

export function ListingCard({ listing }: { listing: Listing }) {
  return <ChannelCard listing={listing} />;
}

export function ListingGrid({ listings }: { listings: Listing[] }) {
  if (listings.length === 0) {
    return (
      <div className="card p-10 text-center">
        <p className="font-semibold text-app-text">No channels match right now</p>
        <p className="mt-1 text-sm text-app-muted">New verified listings are added regularly — try a wider category below.</p>
        <Link href="/listings" className="btn-primary mt-4">Browse all channels</Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
      {listings.map((l) => (
        <ChannelCard key={l.id} listing={l} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Buy categories                                                      */
/* ------------------------------------------------------------------ */

export interface BuyCategory {
  slug: string;
  title: string;
  short: string;
  blurb: string;
  match: (l: Listing) => boolean;
  preset: Partial<ListingFilters>;
  presetNote: string;
  /** Sentence-case CTA / related-pill wording. */
  cta: string;
}

const AGED_CUTOFF_YEAR = new Date().getFullYear() - 2;

export const BUY_CATEGORIES: BuyCategory[] = [
  {
    slug: "with-1000-subscribers",
    title: "YouTube Channels with 1,000 Subscribers",
    short: "1,000 Subscribers",
    blurb: "Starter channels past the first big milestone — a running start without paying for a large audience.",
    match: (l) => l.subscribers >= 1000,
    preset: { minSubs: "1000" },
    presetNote: "Preset filter: 1,000+ subscribers",
    cta: "YouTube channels with 1,000 subscribers",
  },
  {
    slug: "with-10000-subscribers",
    title: "YouTube Channels with 10,000 Subscribers",
    short: "10,000 Subscribers",
    blurb: "Established channels with a proven audience and steady uploads, at a sensible price.",
    match: (l) => l.subscribers >= 10000,
    preset: { minSubs: "10000" },
    presetNote: "Preset filter: 10,000+ subscribers",
    cta: "YouTube channels with 10K subscribers",
  },
  {
    slug: "with-100000-subscribers",
    title: "YouTube Channels with 100,000 Subscribers",
    short: "100K Subscribers",
    blurb: "Six-figure channels with serious watch time and brand-deal potential, checked before listing.",
    match: (l) => l.subscribers >= 100000,
    preset: { minSubs: "100000" },
    presetNote: "Preset filter: 100,000+ subscribers",
    cta: "YouTube channels with 100K subscribers",
  },
  {
    slug: "with-1000000-subscribers",
    title: "YouTube Channels with 1,000,000 Subscribers",
    short: "1M+ Subscribers",
    blurb: "Million-subscriber channels are rare and move fast — always through full escrow transfer.",
    match: (l) => l.subscribers >= 1000000,
    preset: { minSubs: "1000000" },
    presetNote: "Preset filter: 1,000,000+ subscribers",
    cta: "YouTube channels with 1M+ subscribers",
  },
  {
    slug: "monetized",
    title: "Pre-Monetized YouTube Channels",
    short: "Pre-Monetized Channels",
    blurb: "Already in the YouTube Partner Program, so ad revenue can start from day one.",
    match: (l) => l.monetized === true,
    preset: { monetization: "monetized" },
    presetNote: "Preset filter: monetized channels only",
    cta: "Buy monetized YouTube channels",
  },
  {
    slug: "aged",
    title: "Aged YouTube Channels",
    short: "Aged Channels",
    blurb: "Older channels with history, trust signals and back-catalogue watch time.",
    match: (l) => l.creationYear <= AGED_CUTOFF_YEAR,
    preset: { creationYearTo: String(AGED_CUTOFF_YEAR) },
    presetNote: `Preset filter: channels created in ${AGED_CUTOFF_YEAR} or earlier`,
    cta: "Aged YouTube channels for sale",
  },
];

export function BrowseByCategory({ current }: { current?: string }) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight text-app-text">Browse by Category</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {BUY_CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            href={`/buy/${c.slug}`}
            className={`card p-4 text-center transition hover:-translate-y-0.5 ${current === c.slug ? "!border-[var(--selected-border)] !bg-[var(--selected-bg)] dark:!bg-app-surface" : ""}`}
          >
            <div className="text-base font-bold text-app-accentText">{c.short}</div>
            <div className="mt-1 text-xs text-app-muted">Verified listings</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HowToBuySteps() {
  const steps = [
    {
      title: "Pick a channel and start a deal",
      text: "Open a listing, check the metrics and seller rating, then click Buy. Guests are asked to sign in first so the deal chat and escrow stay tied to your account.",
    },
    {
      title: "Pay into escrow — never direct",
      text: "Your payment is held by ChaneelSwap, not sent to the seller. Our agent supervises the Brand Account transfer and gives you manager access to inspect everything.",
    },
    {
      title: "Inspect for 7 days, then take ownership",
      text: "Review analytics and content during the inspection window. Once primary ownership moves to you and you confirm, escrow releases the payment to the seller.",
    },
  ];
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight text-app-text">How to Buy a Channel</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <div key={i} className="panel">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-app-secondaryBg text-base font-extrabold text-app-accentText">
              {i + 1}
            </div>
            <h3 className="mt-3 font-bold text-app-text">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
