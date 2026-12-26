"use client";

import { useState } from "react";
import { countries, languages, niches } from "@/lib/config";
import type { ListingView } from "./ChannelCard";
import { useStore } from "@/lib/store";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";
import ThemedSelect from "./ThemedSelect";

export interface ListingFilters {
  search: string;
  niche: string;
  language: string;
  country: string;
  monetization: string;
  minPrice: string;
  maxPrice: string;
  minSubs: string;
  maxSubs: string;
  minRevenue: string;
  maxRevenue: string;
  sort: string;
  instantOnly: boolean;
  verifiedOnly: boolean;
  favOnly: boolean;
  minViews48h: string;
  minViews28d: string;
  minViews12m: string;
  minWatch90d: string;
  minWatch12m: string;
  minRpm: string;
  minRevenueYear: string;
  creationYearFrom: string;
  creationYearTo: string;
  lastUploadFrom: string;
  lastUploadTo: string;
  contentType: string;
  audienceAgeFrom: string;
  audienceAgeTo: string;
  advancedFeatures: string;
}

export const emptyFilters: ListingFilters = {
  search: "", niche: "all", language: "all", country: "all", monetization: "all",
  minPrice: "", maxPrice: "", minSubs: "", maxSubs: "", minRevenue: "", maxRevenue: "",
  sort: "featured", instantOnly: false, verifiedOnly: false, favOnly: false,
  minViews48h: "", minViews28d: "", minViews12m: "", minWatch90d: "", minWatch12m: "",
  minRpm: "", minRevenueYear: "", creationYearFrom: "", creationYearTo: "",
  lastUploadFrom: "", lastUploadTo: "", contentType: "all",
  audienceAgeFrom: "", audienceAgeTo: "", advancedFeatures: "all",
};

type AnyListing = ListingView & Record<string, any>;

function num(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function active(until?: string | null): boolean {
  return !!until && new Date(until).getTime() > Date.now();
}

export function marketplaceOrder(a: AnyListing, b: AnyListing): number {
  const pinA = active(a.pinnedUntil) ? 1 : 0;
  const pinB = active(b.pinnedUntil) ? 1 : 0;
  if (pinA !== pinB) return pinB - pinA;
  const recA = active(a.recommendedUntil) || a.featured ? 1 : 0;
  const recB = active(b.recommendedUntil) || b.featured ? 1 : 0;
  if (recA !== recB) return recB - recA;
  const scoreA = a.performanceScore ?? 0;
  const scoreB = b.performanceScore ?? 0;
  if (scoreA !== scoreB) return scoreB - scoreA;
  return new Date(b.bumpedAt ?? b.createdAt).getTime() - new Date(a.bumpedAt ?? a.createdAt).getTime();
}

export function applyFilters(listings: ListingView[], f: ListingFilters): ListingView[] {
  const q = f.search.trim().toLowerCase();
  const out = (listings as AnyListing[]).filter((l) => {
    if (q && !`${l.channelName} ${l.niche} ${l.description}`.toLowerCase().includes(q)) return false;
    if (f.niche !== "all" && l.niche !== f.niche) return false;
    if (f.language !== "all" && l.language !== f.language) return false;
    if (f.country !== "all" && l.country !== f.country) return false;
    if (f.monetization === "monetized" && !l.monetized) return false;
    if (f.monetization === "not" && l.monetized) return false;
    if (f.instantOnly && !l.instant) return false;
    if (f.verifiedOnly && !l.verified) return false;
    const minPrice = num(f.minPrice); if (minPrice !== null && l.price < minPrice) return false;
    const maxPrice = num(f.maxPrice); if (maxPrice !== null && l.price > maxPrice) return false;
    const minSubs = num(f.minSubs); if (minSubs !== null && l.subscribers < minSubs) return false;
    const maxSubs = num(f.maxSubs); if (maxSubs !== null && l.subscribers > maxSubs) return false;
    const minRev = num(f.minRevenue); if (minRev !== null && l.monthlyRevenue < minRev) return false;
    const maxRev = num(f.maxRevenue); if (maxRev !== null && l.monthlyRevenue > maxRev) return false;
    const minV48 = num(f.minViews48h); if (minV48 !== null && (l.views48h ?? 0) < minV48) return false;
    const minV28 = num(f.minViews28d); if (minV28 !== null && (l.views28d ?? l.monthlyViews ?? 0) < minV28) return false;
    const minV12 = num(f.minViews12m); if (minV12 !== null && (l.views12m ?? 0) < minV12) return false;
    const minW90 = num(f.minWatch90d); if (minW90 !== null && (l.watchTime90d ?? 0) < minW90) return false;
    const minW12 = num(f.minWatch12m); if (minW12 !== null && (l.watchTime12m ?? 0) < minW12) return false;
    const minRpm = num(f.minRpm); if (minRpm !== null && (l.rpm ?? 0) < minRpm) return false;
    const minRevY = num(f.minRevenueYear); if (minRevY !== null && (l.revenueLastYear ?? 0) < minRevY) return false;
    const year = l.creationYear ?? (l.creationDate ? new Date(l.creationDate).getFullYear() : undefined);
    const cyFrom = num(f.creationYearFrom); if (cyFrom !== null && (year ?? 0) < cyFrom) return false;
    const cyTo = num(f.creationYearTo); if (cyTo !== null && (year ?? 9999) > cyTo) return false;
    if (f.lastUploadFrom && l.lastUpload && new Date(l.lastUpload) < new Date(f.lastUploadFrom)) return false;
    if (f.lastUploadTo && l.lastUpload && new Date(l.lastUpload) > new Date(f.lastUploadTo)) return false;
    if (f.contentType !== "all" && (l.contentType ?? "Mixed") !== f.contentType) return false;
    const ageFrom = num(f.audienceAgeFrom); if (ageFrom !== null && (l.audienceAgeTo ?? 99) < ageFrom) return false;
    const ageTo = num(f.audienceAgeTo); if (ageTo !== null && (l.audienceAgeFrom ?? 0) > ageTo) return false;
    if (f.advancedFeatures !== "all" && String(l.advancedFeatures ?? 0) !== f.advancedFeatures) return false;
    return true;
  });
  switch (f.sort) {
    case "newest": out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()); break;
    case "price-desc": out.sort((a, b) => b.price - a.price); break;
    case "subs-desc": out.sort((a, b) => b.subscribers - a.subscribers); break;
    case "income-desc": out.sort((a, b) => b.monthlyRevenue - a.monthlyRevenue); break;
    default: out.sort(marketplaceOrder);
  }
  return out;
}

function RangeInputs({ label, from, to, onFrom, onTo, fromPh = "From", toPh = "To" }: {
  label: string; from: string; to: string; onFrom: (v: string) => void; onTo: (v: string) => void; fromPh?: string; toPh?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2">
        <input className="input" inputMode="numeric" placeholder={fromPh} value={from} onChange={(e) => onFrom(e.target.value)} />
        <span className="text-app-muted lg:hidden">–</span>
        <input className="input" inputMode="numeric" placeholder={toPh} value={to} onChange={(e) => onTo(e.target.value)} />
      </div>
    </div>
  );
}

export default function FiltersBar({ filters, onChange, presetNote }: {
  filters: ListingFilters; onChange: (f: ListingFilters) => void; presetNote?: string;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const store = useStore();
  const { user } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const set = (patch: Partial<ListingFilters>) => onChange({ ...filters, ...patch });

  function onSaveSearch() {
    if (!user) { openAuth("signin"); return; }
    const name = filters.search.trim() || `${filters.niche !== "all" ? filters.niche : "All"} channels`;
    const n = (v: string) => (v.trim() ? Number(v.replace(/[^0-9.]/g, "")) : undefined);
    store.saveSearch(name, {
      search: filters.search || undefined,
      niche: filters.niche !== "all" ? filters.niche : undefined,
      language: filters.language !== "all" ? filters.language : undefined,
      country: filters.country !== "all" ? filters.country : undefined,
      monetization: filters.monetization as "all" | "monetized" | "not",
      minPrice: n(filters.minPrice), maxPrice: n(filters.maxPrice),
      minSubs: n(filters.minSubs), maxSubs: n(filters.maxSubs),
      minRevenue: n(filters.minRevenue), maxRevenue: n(filters.maxRevenue),
      minViews48h: n(filters.minViews48h), minViews28d: n(filters.minViews28d), minViews12m: n(filters.minViews12m),
      minWatch90d: n(filters.minWatch90d), minWatch12m: n(filters.minWatch12m),
      minRpm: n(filters.minRpm), minRevenueYear: n(filters.minRevenueYear),
      creationYearFrom: n(filters.creationYearFrom), creationYearTo: n(filters.creationYearTo),
      contentType: filters.contentType !== "all" ? filters.contentType : undefined,
      instantOnly: filters.instantOnly || undefined,
      verifiedOnly: filters.verifiedOnly || undefined,
    } as any);
    toast("Search saved to your profile", "success");
  }

  const mLabel = "mb-1 block text-[16px] font-medium leading-[20px] text-app-text";
  const mInput = "input h-10 min-w-0 !rounded-[10px] !px-2.5 !py-0 !text-[14px]";

  function onBookmark() {
    if (!user) { openAuth("signin"); return; }
    set({ favOnly: !filters.favOnly });
    toast(filters.favOnly ? "Showing all channels" : "Showing your favourite channels", "info");
  }

  function onSearch() {
    toast("Filters applied", "success");
    document.getElementById("marketplace-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="filters-wrap lg:!rounded-[18px] lg:!p-[21.2px]">
      {presetNote && (
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-app-secondaryBg px-3 py-1 text-xs font-semibold text-app-accentText">{presetNote}</p>
      )}

      {/* ---- Mobile filters (reference layout) ---- */}
      <div className="md:hidden">
        <div className="grid grid-cols-2 gap-x-3 gap-y-3">
          <div>
            <label className={mLabel}>Subscribers</label>
            <div className="flex gap-2">
              <input className={mInput} inputMode="numeric" placeholder="from" value={filters.minSubs} onChange={(e) => set({ minSubs: e.target.value })} aria-label="Subscribers from" />
              <input className={mInput} inputMode="numeric" placeholder="to" value={filters.maxSubs} onChange={(e) => set({ maxSubs: e.target.value })} aria-label="Subscribers to" />
            </div>
          </div>
          <div>
            <label className={mLabel}>Price</label>
            <div className="flex gap-2">
              <input className={mInput} inputMode="numeric" placeholder="$0" value={filters.minPrice} onChange={(e) => set({ minPrice: e.target.value })} aria-label="Price from" />
              <input className={mInput} inputMode="numeric" placeholder="$100,000" value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} aria-label="Price to" />
            </div>
          </div>
          <div>
            <label className={mLabel}>Monetization</label>
            <div className="relative">
              <ThemedSelect className={`${mInput} appearance-none pr-9`} value={filters.monetization} onChange={(e) => set({ monetization: e.target.value })} aria-label="Monetization">
                <option value="all">All</option>
                <option value="monetized">Monetized</option>
                <option value="not">Not monetized</option>
              </ThemedSelect>
            </div>
          </div>
          <div>
            <label className={mLabel}>Language</label>
            <div className="relative">
              <ThemedSelect className={`${mInput} appearance-none pr-9`} value={filters.language} onChange={(e) => set({ language: e.target.value })} aria-label="Language">
                <option value="all">All</option>
                {languages.map((n) => <option key={n} value={n}>{n}</option>)}
              </ThemedSelect>
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            aria-expanded={advancedOpen}
            aria-label="More filters"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#2952FF] text-white transition hover:brightness-110"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
              <circle cx="15" cy="7" r="2" fill="currentColor" stroke="none" />
              <circle cx="9" cy="12" r="2" fill="currentColor" stroke="none" />
              <circle cx="17" cy="17" r="2" fill="currentColor" stroke="none" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...emptyFilters, sort: filters.sort })}
            aria-label="Reset filters"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-app-border bg-app-surface text-app-accentText transition hover:border-[#2952FF]"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 12a8 8 0 11-2.34-5.66M20 4v4h-4" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onBookmark}
            aria-label="Show favourite channels"
            aria-pressed={filters.favOnly}
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] border transition ${
              filters.favOnly
                ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
                : "border-app-border bg-app-surface text-app-accentText hover:border-[#2952FF]"
            }`}
          >
            <svg className="h-5 w-5" fill={filters.favOnly ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinejoin="round" d="M6 3.5h12V21l-6-4.2L6 21V3.5z" />
            </svg>
          </button>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onSearch}
            aria-label="Search channels"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#2952FF] text-white transition hover:brightness-110"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M20.5 20.5L16.7 16.7" />
            </svg>
          </button>
        </div>
      </div>

      {/* ---- Desktop filters (unchanged) ---- */}
      <div className="hidden md:block">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-[18px] lg:[&_.label]:text-[14.126px] lg:[&_.label]:font-medium lg:[&_.input]:h-[35px] lg:[&_.input]:rounded-[8.8px] lg:[&_.input]:px-[14.1px] lg:[&_.input]:py-0 lg:[&_.input]:text-[12.36px] lg:[&_.input]:min-w-0">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="label">Search</label>
          <input className="input" placeholder="Channel Name" value={filters.search} onChange={(e) => set({ search: e.target.value })} />
        </div>
        <RangeInputs label="Price" from={filters.minPrice} to={filters.maxPrice} onFrom={(v) => set({ minPrice: v })} onTo={(v) => set({ maxPrice: v })} fromPh="$0" toPh="$100,000" />
        <div>
          <label className="label">Niche</label>
          <ThemedSelect className="input" value={filters.niche} onChange={(e) => set({ niche: e.target.value })}>
            <option value="all">All</option>
            {niches.map((n) => <option key={n} value={n}>{n}</option>)}
          </ThemedSelect>
        </div>
        <div>
          <label className="label">Language</label>
          <ThemedSelect className="input" value={filters.language} onChange={(e) => set({ language: e.target.value })}>
            <option value="all">All</option>
            {languages.map((n) => <option key={n} value={n}>{n}</option>)}
          </ThemedSelect>
        </div>
        <div>
          <label className="label">Country</label>
          <ThemedSelect className="input" value={filters.country} onChange={(e) => set({ country: e.target.value })}>
            <option value="all">All</option>
            {countries.map((n) => <option key={n} value={n}>{n}</option>)}
          </ThemedSelect>
        </div>
        <div>
          <label className="label">Monetization</label>
          <ThemedSelect className="input" value={filters.monetization} onChange={(e) => set({ monetization: e.target.value })}>
            <option value="all">All</option>
            <option value="monetized">Monetized</option>
            <option value="not">Not monetized</option>
          </ThemedSelect>
        </div>
        <RangeInputs label="Subscribers" from={filters.minSubs} to={filters.maxSubs} onFrom={(v) => set({ minSubs: v })} onTo={(v) => set({ maxSubs: v })} fromPh="from" toPh="to" />
        <RangeInputs label="Revenue monthly ($)" from={filters.minRevenue} to={filters.maxRevenue} onFrom={(v) => set({ minRevenue: v })} onTo={(v) => set({ maxRevenue: v })} fromPh="from" toPh="to" />
      </div>

      </div>

      {advancedOpen && (
        <div className="mt-4 space-y-5 border-t border-app-border pt-4">
          {/* Mobile-only: fields that live in the desktop grid above */}
          <div className="space-y-4 md:hidden">
            <div>
              <label className="label">Search</label>
              <input className="input" placeholder="Search channels, niches…" value={filters.search} onChange={(e) => set({ search: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Niche</label>
                <ThemedSelect className="input" value={filters.niche} onChange={(e) => set({ niche: e.target.value })}>
                  <option value="all">All niches</option>
                  {niches.map((n) => <option key={n} value={n}>{n}</option>)}
                </ThemedSelect>
              </div>
              <div>
                <label className="label">Country</label>
                <ThemedSelect className="input" value={filters.country} onChange={(e) => set({ country: e.target.value })}>
                  <option value="all">All countries</option>
                  {countries.map((n) => <option key={n} value={n}>{n}</option>)}
                </ThemedSelect>
              </div>
            </div>
            <RangeInputs label="Revenue monthly ($)" from={filters.minRevenue} to={filters.maxRevenue} onFrom={(v) => set({ minRevenue: v })} onTo={(v) => set({ maxRevenue: v })} />
          </div>
          <div>
            <h4 className="mb-2 text-sm font-bold text-app-text">Views</h4>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Views 48h (min)</label><input className="input" inputMode="numeric" value={filters.minViews48h} onChange={(e) => set({ minViews48h: e.target.value })} placeholder="0" /></div>
              <div><label className="label">Views 28 days (min)</label><input className="input" inputMode="numeric" value={filters.minViews28d} onChange={(e) => set({ minViews28d: e.target.value })} placeholder="0" /></div>
              <div><label className="label">Views 12 months (min)</label><input className="input" inputMode="numeric" value={filters.minViews12m} onChange={(e) => set({ minViews12m: e.target.value })} placeholder="0" /></div>
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-bold text-app-text">Watch time &amp; earnings</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div><label className="label">Watch time 90d, hours (min)</label><input className="input" inputMode="numeric" value={filters.minWatch90d} onChange={(e) => set({ minWatch90d: e.target.value })} placeholder="0" /></div>
              <div><label className="label">Watch time 12m, hours (min)</label><input className="input" inputMode="numeric" value={filters.minWatch12m} onChange={(e) => set({ minWatch12m: e.target.value })} placeholder="0" /></div>
              <div><label className="label">RPM $ (min)</label><input className="input" inputMode="decimal" value={filters.minRpm} onChange={(e) => set({ minRpm: e.target.value })} placeholder="0" /></div>
              <div><label className="label">Revenue last year $ (min)</label><input className="input" inputMode="numeric" value={filters.minRevenueYear} onChange={(e) => set({ minRevenueYear: e.target.value })} placeholder="0" /></div>
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-bold text-app-text">Channel age &amp; activity</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <RangeInputs label="Creation year" from={filters.creationYearFrom} to={filters.creationYearTo} onFrom={(v) => set({ creationYearFrom: v })} onTo={(v) => set({ creationYearTo: v })} fromPh="2015" toPh="2026" />
              <div><label className="label">Last upload from</label><input type="date" className="input" value={filters.lastUploadFrom} onChange={(e) => set({ lastUploadFrom: e.target.value })} /></div>
              <div><label className="label">Last upload to</label><input type="date" className="input" value={filters.lastUploadTo} onChange={(e) => set({ lastUploadTo: e.target.value })} /></div>
              <div>
                <label className="label">Content type</label>
                <ThemedSelect className="input" value={filters.contentType} onChange={(e) => set({ contentType: e.target.value })}>
                  <option value="all">All</option><option value="Shorts">Shorts</option><option value="Long">Long-form</option><option value="Mixed">Mixed</option>
                </ThemedSelect>
              </div>
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-bold text-app-text">Audience &amp; features</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <RangeInputs label="Audience age" from={filters.audienceAgeFrom} to={filters.audienceAgeTo} onFrom={(v) => set({ audienceAgeFrom: v })} onTo={(v) => set({ audienceAgeTo: v })} fromPh="18" toPh="44" />
              <div>
                <label className="label">Advanced features</label>
                <ThemedSelect className="input" value={filters.advancedFeatures} onChange={(e) => set({ advancedFeatures: e.target.value })}>
                  <option value="all">All</option><option value="3">3 features</option><option value="2">2 features</option><option value="1">1 feature</option><option value="0">None</option>
                </ThemedSelect>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-5 hidden flex-wrap items-center gap-2 md:flex lg:mt-[21px] lg:flex-nowrap">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          aria-expanded={advancedOpen}
          aria-label={advancedOpen ? "Hide advanced filters" : "Show advanced filters"}
          title={advancedOpen ? "Hide advanced filters" : "Show advanced filters"}
          className="flex h-[35px] w-[35px] shrink-0 items-center justify-center rounded-[10.6px] bg-[#2952FF] text-white transition hover:brightness-110"
        >
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
            <circle cx="15" cy="7" r="2" fill="currentColor" stroke="none" />
            <circle cx="9" cy="12" r="2" fill="currentColor" stroke="none" />
            <circle cx="17" cy="17" r="2" fill="currentColor" stroke="none" />
          </svg>
        </button>
        <button type="button" className="btn-secondary border border-transparent lg:!h-[35px] lg:!w-[98px] lg:!rounded-[10.6px] lg:!px-0 lg:!py-0 lg:!text-[12.36px] lg:!font-normal dark:lg:border-[#32477B]" onClick={() => onChange({ ...emptyFilters, sort: filters.sort })}>Reset Filters</button>
        <button type="button" className="btn-secondary border border-transparent lg:!h-[35px] lg:!w-[117px] lg:!rounded-[10.6px] lg:!px-0 lg:!py-0 lg:!text-[12.36px] lg:!font-normal dark:lg:border-[#32477B]" onClick={onSaveSearch}>
          <svg className="hidden h-3.5 w-3.5 lg:block" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinejoin="round" d="M6 3.5h12V21l-6-4.2L6 21V3.5z" /></svg>
          Save Search
        </button>
        <span className="hidden flex-1 lg:block" />
        <button type="button" className="btn-primary lg:!h-[35px] lg:!w-[162px] lg:!rounded-[10.6px] lg:!px-0 lg:!py-0 lg:!text-[14.126px] lg:!font-medium" onClick={() => toast("Filters applied", "success")}>
          <svg className="hidden h-4 w-4 lg:block" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path strokeLinecap="round" d="M20.5 20.5L16.7 16.7" /></svg>
          <span className="lg:hidden">Search channels</span>
          <span className="hidden lg:inline">Search</span>
        </button>
      </div>
    </div>
  );
}
