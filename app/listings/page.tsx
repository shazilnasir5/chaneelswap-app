"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import MarketplaceGrid from "@/components/MarketplaceGrid";
import type { ListingView } from "@/components/ChannelCard";

function ListingsInner() {
  const { db } = useStore();
  const params = useSearchParams();
  const niche = params.get("niche") ?? undefined;
  const search = params.get("q") ?? undefined;
  const savedSearchId = params.get("savedSearch") ?? undefined;
  const { mySavedSearches } = useStore();
  const saved = savedSearchId ? mySavedSearches().find((s) => s.id === savedSearchId) : undefined;
  const sf: any = saved?.filters ?? {};
  const str = (v: any) => (v === undefined || v === null ? "" : String(v));

  const liveListings = useMemo(
    () => db.listings.filter((l) => l.status === "live") as ListingView[],
    [db.listings]
  );

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <nav className="mb-3 text-sm text-app-muted">
        <a href="/" className="link">Home</a> <span aria-hidden>/</span>{" "}
        <span className="font-medium text-app-text">Buy Channels</span>
      </nav>
      <h1 className="text-[28px] font-bold leading-tight tracking-tight text-app-text sm:text-3xl">Buy YouTube channels</h1>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-app-muted">
        Every listing below comes from an identity-verified seller and is protected by escrow. Filter by niche,
        language, revenue and more — or open the advanced filters to search by watch time, RPM and channel age.
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="card flex items-center gap-3 p-4">
          <span className="relative flex h-3 w-3 shrink-0"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60" /><span className="relative inline-flex h-3 w-3 rounded-full bg-green-500" /></span>
          <div><div className="text-2xl font-extrabold leading-none text-app-text">{liveListings.length.toLocaleString("en-US")} <span className="text-sm font-bold text-green-500">LIVE</span></div><div className="mt-1 text-xs text-app-muted">verified listed channels</div></div>
        </div>
        <div className="card p-4">
          <div className="text-2xl font-extrabold leading-none text-app-text">{liveListings.filter((l) => l.monetized).length.toLocaleString("en-US")}</div>
          <div className="mt-1 text-xs text-app-muted">monetized &amp; ready to earn</div>
        </div>
        <div className="card col-span-2 flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-app-secondaryBg text-app-accentText"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg></span>
          <p className="text-sm font-semibold text-app-text">Built-in escrow saves your money until full ownership</p>
        </div>
      </div>
      <div className="mt-6">
        <MarketplaceGrid
          key={savedSearchId ?? "default"}
          listings={liveListings}
          presetNote={saved ? `Saved search: ${saved.name}` : undefined}
          initialFilters={{
            niche: sf.niche ?? niche ?? "all",
            search: sf.search ?? search ?? "",
            language: sf.language ?? "all",
            country: sf.country ?? "all",
            monetization: sf.monetization ?? "all",
            minPrice: str(sf.minPrice), maxPrice: str(sf.maxPrice),
            minSubs: str(sf.minSubs), maxSubs: str(sf.maxSubs),
            minRevenue: str(sf.minRevenue), maxRevenue: str(sf.maxRevenue),
            minViews48h: str(sf.minViews48h), minViews28d: str(sf.minViews28d), minViews12m: str(sf.minViews12m),
            minWatch90d: str(sf.minWatch90d), minWatch12m: str(sf.minWatch12m),
            minRpm: str(sf.minRpm), minRevenueYear: str(sf.minRevenueYear),
            creationYearFrom: str(sf.creationYearFrom), creationYearTo: str(sf.creationYearTo),
            contentType: sf.contentType ?? "all",
            instantOnly: !!sf.instantOnly, verifiedOnly: !!sf.verifiedOnly,
          }}
          batchSize={12}
          mobileHeading="Featured YouTube channels"
        />
      </div>
    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-site px-4 py-10 text-app-muted sm:px-6">Loading channels…</div>}>
      <ListingsInner />
    </Suspense>
  );
}
