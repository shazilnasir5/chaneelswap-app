"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChannelAvatar } from "@/components/ChannelCard";
import {
  PROMOTION_CATALOG,
  PROMOTION_TYPES,
  formatSubs,
  formatUsd,
  hasGoodPrice,
  isAutoUpdating,
  isPinned,
  isRecommended,
  siteConfig,
} from "@/lib/config";
import { useStore } from "@/lib/store";
import type { Listing, ListingStatus, PromotionType } from "@/lib/types";
import { VerifiedSeal } from "@/components/VerifiedSeal";

function statusBadge(status: ListingStatus) {
  switch (status) {
    case "live":
      return <span className="badge bg-emerald-100 text-emerald-800">Live</span>;
    case "pending":
      return <span className="badge bg-amber-100 text-amber-800">Pending review</span>;
    case "rejected":
      return <span className="badge bg-red-100 text-red-800">Rejected</span>;
    case "sold":
      return <span className="badge bg-violet-100 text-violet-800">Sold</span>;
    case "paused":
      return <span className="badge bg-slate-200 text-slate-700">Paused</span>;
  }
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function promotionState(listing: Listing, type: PromotionType): string | null {
  switch (type) {
    case "recommended":
      return isRecommended(listing) ? `Active until ${formatDate(listing.recommendedUntil!)}` : null;
    case "max_fire":
      return isPinned(listing) ? `Pinned until ${formatDate(listing.pinnedUntil!)}` : null;
    case "good_price":
      return hasGoodPrice(listing) ? `Active until ${formatDate(listing.goodPriceUntil!)}` : null;
    case "performance_review":
      return listing.performanceScore !== null ? `Score: ${listing.performanceScore}/100` : null;
    case "auto_update":
      return isAutoUpdating(listing) ? `Active until ${formatDate(listing.autoUpdateUntil!)}` : null;
  }
}

export default function MyListingsPage() {
  const { user, ready, db, setListingStatus, purchasePromotion, requestDueDiligence, deleteListing } = useStore();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingBoost, setPendingBoost] = useState<{ listingId: string; type: PromotionType } | null>(null);
  const handledBoost = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const listingId = params.get("listing");
    const type = params.get("promote") as PromotionType | null;
    if (listingId && type && Object.prototype.hasOwnProperty.call(PROMOTION_CATALOG, type)) setPendingBoost({ listingId, type });
  }, []);

  useEffect(() => {
    if (!user || !pendingBoost || handledBoost.current) return;
    const listing = db.listings.find((item) => item.id === pendingBoost.listingId && item.sellerId === user.id);
    if (!listing) return;
    handledBoost.current = true;
    const result = purchasePromotion(listing.id, pendingBoost.type);
    setMessage(result.ok
      ? { ok: true, text: `${PROMOTION_CATALOG[pendingBoost.type].label} is now active on ${listing.channelName}.` }
      : { ok: false, text: `${result.error ?? "Promotion could not be activated."} You can top up your balance and buy it below.` });
    window.history.replaceState({}, "", "/my-listings");
  }, [user, db.listings, pendingBoost, purchasePromotion]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">Loading…</div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Please sign in</h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to your {siteConfig.name} account to manage your listings.
          </p>
          <Link href="/login" className="btn-primary mt-6">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const listings = db.listings.filter((l) => l.sellerId === user.id);
  const hasPending = listings.some((l) => l.status === "pending");

  function buyPromotion(listing: Listing, type: PromotionType) {
    const result = purchasePromotion(listing.id, type);
    setMessage(
      result.ok
        ? { ok: true, text: `${PROMOTION_CATALOG[type].label} is now active on ${listing.channelName}.` }
        : { ok: false, text: result.error ?? "Something went wrong." }
    );
  }

  function requestReport(listing: Listing) {
    const result = requestDueDiligence(listing.id);
    setMessage(
      result.ok
        ? {
            ok: true,
            text: result.request?.free
              ? `Due-diligence report requested for ${listing.channelName} — free for this listing. Our team will complete it within 24 hours.`
              : `Due-diligence report requested for ${listing.channelName}. $${siteConfig.dueDiligencePrice} was taken from your balance.`,
          }
        : { ok: false, text: result.error ?? "Something went wrong." }
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">My listings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Channels you have listed for sale on {siteConfig.name}. Promotions are paid from your balance.
          </p>
        </div>
        <Link href="/sell" className="btn-primary">
          List a channel
        </Link>
      </div>

      <div className="card mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your balance</div>
          <div className="text-2xl font-extrabold text-slate-900">{formatUsd(user.balance)}</div>
        </div>
        <Link href="/profile/balance" className="btn-secondary">Top up</Link>
      </div>

      {message && (
        <div
          className={`mt-4 rounded-2xl border px-5 py-4 text-sm ${
            message.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"
          }`}
          role="status"
        >
          {message.text}
        </div>
      )}

      {hasPending && (
        <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm text-blue-900">
          <span className="font-semibold">Listing under review:</span> new listings start with a
          pending status while our team checks the details. Once approved, the status changes to
          Live and buyers can start a deal.
        </div>
      )}

      {listings.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">No listings yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            You have not listed a channel yet. Listing is free, and every sale is protected by
            escrow from start to finish.
          </p>
          <Link href="/sell" className="btn-primary mt-6">
            Sell your channel
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {listings.map((listing) => {
            const ddRequest = db.dueDiligenceRequests.find(
              (r) => r.listingId === listing.id && (r.status === "requested" || r.status === "in_progress")
            );
            const ddFree = listing.monetized && listing.price >= siteConfig.dueDiligenceFreeMinPrice;
            return (
              <div key={listing.id} className="card p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <ChannelAvatar listing={listing} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-bold text-slate-900">{listing.channelName}</h2>
                        {statusBadge(listing.status)}
                        {listing.verified && <span className="badge inline-flex items-center gap-1 bg-emerald-100 text-emerald-800"><VerifiedSeal className="h-3.5 w-3.5" /> Verified</span>}
                        {listing.instant && <span className="badge bg-blue-100 text-blue-800">⚡ Instant</span>}
                        {isPinned(listing) && <span className="badge bg-red-100 text-red-800">📌 Pinned</span>}
                        {isRecommended(listing) && <span className="badge bg-emerald-100 text-emerald-800">Recommended</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {listing.niche} · {listing.language} · {listing.country}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatSubs(listing.subscribers)} subscribers ·{" "}
                        {listing.monthlyRevenue > 0 ? `${formatUsd(listing.monthlyRevenue)}/mo revenue` : "No revenue yet"}
                        {listing.performanceScore !== null && ` · Score ${listing.performanceScore}/100`}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-lg font-extrabold text-slate-900">{formatUsd(listing.price)}</div>
                    <div className="text-xs text-slate-500">Asking price</div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href={`/channel/${listing.id}`} className="btn-secondary !px-4 !py-2">
                      View
                    </Link>
                    {listing.status === "live" && (
                      <button
                        type="button"
                        className="btn-secondary !px-4 !py-2"
                        onClick={() => setListingStatus(listing.id, "paused")}
                      >
                        Pause
                      </button>
                    )}
                    <button type="button" className="btn-secondary !px-4 !py-2 !text-red-600"
                      onClick={() => { if (window.confirm(`Remove ${listing.channelName}? This frees one of your 10 listing slots.`)) { deleteListing(listing.id); setMessage({ ok: true, text: `${listing.channelName} removed.` }); } }}>
                      Remove
                    </button>
                    {listing.status === "paused" && (
                      <button
                        type="button"
                        className="btn-primary !px-4 !py-2"
                        onClick={() => setListingStatus(listing.id, "live")}
                      >
                        Resume
                      </button>
                    )}
                  </div>
                </div>

                {/* Promotions */}
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <h3 className="text-sm font-bold text-slate-900">Sell faster — promotions</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Order in Featured: pinned first, then Recommended, then performance score, then newest.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {PROMOTION_TYPES.map((type) => {
                      const info = PROMOTION_CATALOG[type];
                      const state = promotionState(listing, type);
                      const afford = user.balance >= info.price;
                      return (
                        <div key={type} className="rounded-xl border border-slate-200 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-semibold text-slate-900">{info.label}</div>
                            <div className="text-sm font-extrabold text-brand-blue">
                              {formatUsd(info.price)}
                              {info.days > 0 && <span className="text-xs font-semibold text-slate-500"> / {info.days}d</span>}
                            </div>
                          </div>
                          <p className="mt-1 text-xs leading-5 text-slate-500">{info.blurb}</p>
                          {state && <p className="mt-2 text-xs font-semibold text-emerald-700">{state}</p>}
                          <button
                            type="button"
                            className="btn-primary mt-3 w-full !py-2 !text-xs"
                            disabled={!afford || listing.status === "sold"}
                            onClick={() => buyPromotion(listing, type)}
                          >
                            {state && type !== "performance_review" ? "Extend" : type === "performance_review" && state ? "Re-run review" : "Buy"}
                          </button>
                          {!afford && <p className="mt-1.5 text-[11px] text-red-600">Balance too low — top up above.</p>}
                        </div>
                      );
                    })}

                    {/* Due diligence */}
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-slate-900">Due Diligence Report</div>
                        <div className="text-sm font-extrabold text-brand-blue">
                          {ddFree ? "Free" : formatUsd(siteConfig.dueDiligencePrice)}
                        </div>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Our team checks analytics, revenue and ownership history. Completed reports add the
                        Verified badge buyers look for.
                        {ddFree ? " Free for this monetized listing." : ""}
                      </p>
                      {listing.verified ? (
                        <p className="mt-2 text-xs font-semibold text-emerald-700">Verified — report complete.</p>
                      ) : ddRequest ? (
                        <p className="mt-2 text-xs font-semibold text-amber-700">
                          Report {ddRequest.status === "in_progress" ? "in progress" : "requested"} — usually done within 24 hours.
                        </p>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary mt-3 w-full !py-2 !text-xs"
                          disabled={!ddFree && user.balance < siteConfig.dueDiligencePrice}
                          onClick={() => requestReport(listing)}
                        >
                          Request report
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
