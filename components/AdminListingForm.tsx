"use client";

// Admin listing form — used both for "Add Channel" (create, goes live
// immediately) and for editing an existing listing from the admin
// listings tab. Core fields map to ListingInput; blank advanced
// metrics are auto-derived from monthly views/revenue via
// defaultListingExtras (same helper the store uses).

import { useMemo, useState } from "react";
import {
  contentTypes,
  countries,
  defaultListingExtras,
  hasGoodPrice,
  isPinned,
  isRecommended,
  languages,
  niches,
} from "@/lib/config";
import type { ContentType, Listing, ListingInput, ListingStatus, User } from "@/lib/types";
import ThemedSelect from "./ThemedSelect";

export interface AdminCreateOptions {
  sellerId: string;
  status?: ListingStatus;
  featured?: boolean;
  recommended?: boolean;
  pinned?: boolean;
  goodPrice?: boolean;
}

interface AdminListingFormProps {
  sellers: User[];
  /** Existing listing to edit, or null to create a new channel. */
  initial: Listing | null;
  onCreate: (data: ListingInput, opts: AdminCreateOptions) => void;
  onUpdate: (id: string, patch: Partial<Listing>) => void;
  onCancel: () => void;
}

const OFFICIAL_SELLER_ID = "u-official-seller";

// Promotion window lengths (days) — mirror adminCreateListing in the store.
const RECOMMENDED_DAYS = 7;
const PINNED_DAYS = 30;
const GOOD_PRICE_DAYS = 5;

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

/** Parse a numeric input: blank → null (auto), otherwise a finite number ≥ 0 or NaN. */
function parseNum(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  return Number(t);
}

function isValidNum(n: number | null): boolean {
  return n === null || (Number.isFinite(n) && n >= 0);
}

function fmtAuto(n: number): string {
  return n.toLocaleString("en-US");
}

export default function AdminListingForm({ sellers, initial, onCreate, onUpdate, onCancel }: AdminListingFormProps) {
  const editing = initial !== null;

  const defaultSellerId =
    initial?.sellerId ??
    (sellers.some((s) => s.id === OFFICIAL_SELLER_ID) ? OFFICIAL_SELLER_ID : sellers[0]?.id ?? "");

  const [sellerId, setSellerId] = useState(defaultSellerId);
  const [status, setStatus] = useState<ListingStatus>(initial?.status ?? "live");
  const [channelName, setChannelName] = useState(initial?.channelName ?? "");
  const [niche, setNiche] = useState(initial?.niche ?? niches[0]);
  const [language, setLanguage] = useState(initial?.language ?? languages[0]);
  const [country, setCountry] = useState(initial?.country ?? countries[0]);
  const [subscribers, setSubscribers] = useState(initial ? String(initial.subscribers) : "");
  const [monthlyRevenue, setMonthlyRevenue] = useState(initial ? String(initial.monthlyRevenue) : "");
  const [monthlyViews, setMonthlyViews] = useState(initial ? String(initial.monthlyViews) : "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [monetized, setMonetized] = useState(initial?.monetized ?? true);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [analyticsNote, setAnalyticsNote] = useState(initial?.analyticsNote ?? "");
  const [channelUrl, setChannelUrl] = useState(initial?.channelUrl ?? "");

  // Artwork
  const [artworkUrl, setArtworkUrl] = useState(initial?.artworkUrl ?? "");
  const [artworkFrom, setArtworkFrom] = useState(initial?.artworkFrom ?? "#2952FF");
  const [artworkTo, setArtworkTo] = useState(initial?.artworkTo ?? "#135DFB");

  // Advanced metrics (blank = auto-derive)
  const [showAdvanced, setShowAdvanced] = useState(editing);
  const [totalViews, setTotalViews] = useState(initial ? String(initial.totalViews) : "");
  const [views48h, setViews48h] = useState(initial ? String(initial.views48h) : "");
  const [views28d, setViews28d] = useState(initial ? String(initial.views28d) : "");
  const [views12m, setViews12m] = useState(initial ? String(initial.views12m) : "");
  const [watchTime90d, setWatchTime90d] = useState(initial ? String(initial.watchTime90d) : "");
  const [watchTime12m, setWatchTime12m] = useState(initial ? String(initial.watchTime12m) : "");
  const [rpm, setRpm] = useState(initial ? String(initial.rpm) : "");
  const [revenueLastYear, setRevenueLastYear] = useState(initial ? String(initial.revenueLastYear) : "");
  const [creationDate, setCreationDate] = useState(initial?.creationDate ?? "");
  const [lastUpload, setLastUpload] = useState(initial?.lastUpload ?? "");
  const [contentType, setContentType] = useState<ContentType>(initial?.contentType ?? "Mixed");
  const [audienceAgeFrom, setAudienceAgeFrom] = useState(initial ? String(initial.audienceAgeFrom) : "");
  const [audienceAgeTo, setAudienceAgeTo] = useState(initial ? String(initial.audienceAgeTo) : "");
  const [advancedFeatures, setAdvancedFeatures] = useState<string>(initial ? String(initial.advancedFeatures) : "");
  const [strikes, setStrikes] = useState<string>(initial ? String(initial.strikes) : "");

  // Trust / promotion toggles
  const [instant, setInstant] = useState(initial?.instant ?? false);
  const [verified, setVerified] = useState(initial?.verified ?? false);
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [recommended, setRecommended] = useState(initial ? isRecommended(initial) : false);
  const [pinned, setPinned] = useState(initial ? isPinned(initial) : false);
  const [goodPrice, setGoodPrice] = useState(initial ? hasGoodPrice(initial) : false);

  const [error, setError] = useState<string | null>(null);

  // Auto-derived defaults, recomputed live from the core numbers so the
  // admin can see exactly what a blank field will become.
  const derived = useMemo(
    () =>
      defaultListingExtras({
        seedKey: initial?.id ?? (channelName.trim() || "admin-channel"),
        monthlyViews: Math.max(0, parseNum(monthlyViews) ?? 0),
        monthlyRevenue: Math.max(0, parseNum(monthlyRevenue) ?? 0),
        monetized,
        createdAt: initial?.createdAt ?? new Date().toISOString(),
      }),
    [initial, channelName, monthlyViews, monthlyRevenue, monetized]
  );

  function windowPatch(
    on: boolean,
    current: string | null | undefined,
    days: number,
    currentlyActive: boolean
  ): string | null {
    if (!on) return null;
    // Keep an already-running window as-is; only start a fresh one when
    // the toggle was just switched on.
    if (currentlyActive && current) return current;
    return addDaysIso(days);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const name = channelName.trim();
    if (name.length < 2) return setError("Please enter the channel name.");
    if (!sellerId) return setError("Please choose a seller for this listing.");

    const priceNum = parseNum(price);
    if (priceNum === null || !Number.isFinite(priceNum) || priceNum <= 0)
      return setError("Please enter an asking price above $0.");

    const numericFields: [string, string][] = [
      ["Subscribers", subscribers],
      ["Monthly revenue", monthlyRevenue],
      ["Monthly views", monthlyViews],
      ["Total views", totalViews],
      ["Views (48h)", views48h],
      ["Views (28 days)", views28d],
      ["Views (12 months)", views12m],
      ["Watch time (90 days)", watchTime90d],
      ["Watch time (12 months)", watchTime12m],
      ["RPM", rpm],
      ["Revenue last year", revenueLastYear],
      ["Audience age from", audienceAgeFrom],
      ["Audience age to", audienceAgeTo],
    ];
    for (const [label, raw] of numericFields) {
      if (!isValidNum(parseNum(raw))) return setError(`${label} must be a number of 0 or more.`);
    }

    const ageFrom = parseNum(audienceAgeFrom) ?? derived.audienceAgeFrom;
    const ageTo = parseNum(audienceAgeTo) ?? derived.audienceAgeTo;
    if (ageTo < ageFrom) return setError("Audience age “to” must be the same as or higher than “from”.");

    const creation = creationDate || derived.creationDate;
    const creationYear = new Date(creation).getUTCFullYear();

    const core: ListingInput = {
      channelName: name,
      niche,
      language,
      country,
      subscribers: Math.round(parseNum(subscribers) ?? 0),
      monthlyRevenue: parseNum(monthlyRevenue) ?? 0,
      monthlyViews: Math.round(parseNum(monthlyViews) ?? 0),
      monetized,
      price: priceNum,
      description:
        description.trim() ||
        "Channel details available on request — contact the seller for full analytics.",
      analyticsNote: analyticsNote.trim() || "Analytics available on request.",
      // Extended fields: explicit value wins, blank falls back to derived.
      totalViews: Math.round(parseNum(totalViews) ?? derived.totalViews),
      views48h: Math.round(parseNum(views48h) ?? derived.views48h),
      views28d: Math.round(parseNum(views28d) ?? derived.views28d),
      views12m: Math.round(parseNum(views12m) ?? derived.views12m),
      watchTime90d: Math.round(parseNum(watchTime90d) ?? derived.watchTime90d),
      watchTime12m: Math.round(parseNum(watchTime12m) ?? derived.watchTime12m),
      rpm: parseNum(rpm) ?? derived.rpm,
      revenueLastYear: Math.round(parseNum(revenueLastYear) ?? derived.revenueLastYear),
      creationDate: creation,
      creationYear: Number.isNaN(creationYear) ? derived.creationYear : creationYear,
      lastUpload: lastUpload || derived.lastUpload,
      contentType,
      audienceAgeFrom: Math.round(ageFrom),
      audienceAgeTo: Math.round(ageTo),
      advancedFeatures: (advancedFeatures === ""
        ? derived.advancedFeatures
        : Number(advancedFeatures)) as 0 | 1 | 2 | 3,
      strikes: (strikes === "" ? derived.strikes : Number(strikes)) as 0 | 1 | 2 | 3,
      verified,
      instant,
      artworkFrom,
      artworkTo,
    };

    const trimmedChannelUrl = channelUrl.trim();
    const trimmedArtworkUrl = artworkUrl.trim();

    if (editing && initial) {
      const patch: Partial<Listing> = {
        ...core,
        sellerId,
        status,
        featured,
        channelUrl: trimmedChannelUrl || initial.channelUrl,
        artworkUrl: trimmedArtworkUrl || undefined,
        recommendedUntil: windowPatch(recommended, initial.recommendedUntil, RECOMMENDED_DAYS, isRecommended(initial)),
        pinnedUntil: windowPatch(pinned, initial.pinnedUntil, PINNED_DAYS, isPinned(initial)),
        goodPriceUntil: windowPatch(goodPrice, initial.goodPriceUntil, GOOD_PRICE_DAYS, hasGoodPrice(initial)),
      };
      onUpdate(initial.id, patch);
    } else {
      const data: ListingInput = { ...core };
      if (trimmedChannelUrl) data.channelUrl = trimmedChannelUrl;
      if (trimmedArtworkUrl) data.artworkUrl = trimmedArtworkUrl;
      onCreate(data, { sellerId, status, featured, recommended, pinned, goodPrice });
    }
  }

  const numField = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    opts: { placeholder?: string; hint?: string; step?: string } = {}
  ) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type="number"
        min="0"
        step={opts.step ?? "1"}
        placeholder={opts.placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {opts.hint && <p className="mt-1 text-xs text-slate-500">{opts.hint}</p>}
    </div>
  );

  const toggleRow = (
    label: string,
    hint: string,
    on: boolean,
    set: (v: boolean) => void,
    windowUntil?: string | null
  ) => (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <div>
        <div className="text-sm font-semibold text-slate-900">{label}</div>
        <div className="text-xs text-slate-500">
          {hint}
          {on && windowUntil
            ? ` Active until ${new Date(windowUntil).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`
            : ""}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        data-on={on}
        onClick={() => set(!on)}
        className="toggle shrink-0"
        aria-label={label}
      />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Seller + status */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="alf-seller">Seller</label>
          <ThemedSelect id="alf-seller" className="input" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
            {sellers.length === 0 && <option value="">No seller accounts yet</option>}
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (@{s.username}){s.id === OFFICIAL_SELLER_ID ? " — official" : ""}
              </option>
            ))}
          </ThemedSelect>
          <p className="mt-1 text-xs text-slate-500">The listing is published under this seller&apos;s profile.</p>
        </div>
        <div>
          <label className="label" htmlFor="alf-status">Status</label>
          <ThemedSelect
            id="alf-status"
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value as ListingStatus)}
          >
            <option value="live">Live — visible on the marketplace</option>
            <option value="pending">Pending — hidden until approved</option>
            <option value="paused">Paused — hidden</option>
            {editing && <option value="rejected">Rejected</option>}
            {editing && <option value="sold">Sold</option>}
          </ThemedSelect>
        </div>
      </div>

      {/* Core fields */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="alf-name">Channel name *</label>
          <input
            id="alf-name"
            className="input"
            type="text"
            placeholder="e.g. Tech Simplified PK"
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label" htmlFor="alf-niche">Niche</label>
          <ThemedSelect id="alf-niche" className="input" value={niche} onChange={(e) => setNiche(e.target.value)}>
            {niches.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </ThemedSelect>
        </div>
        <div>
          <label className="label" htmlFor="alf-language">Language</label>
          <ThemedSelect id="alf-language" className="input" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </ThemedSelect>
        </div>
        <div>
          <label className="label" htmlFor="alf-country">Country</label>
          <ThemedSelect id="alf-country" className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
            {countries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </ThemedSelect>
        </div>
        {numField("alf-subs", "Subscribers", subscribers, setSubscribers, { placeholder: "e.g. 45000" })}
        {numField("alf-revenue", "Monthly revenue (USD)", monthlyRevenue, setMonthlyRevenue, {
          placeholder: "e.g. 350",
          step: "0.01",
        })}
        {numField("alf-views", "Monthly views", monthlyViews, setMonthlyViews, { placeholder: "e.g. 250000" })}
        {numField("alf-price", "Asking price (USD) *", price, setPrice, { placeholder: "e.g. 2500", step: "0.01" })}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-slate-900">Monetized</div>
            <div className="text-xs text-slate-500">Accepted into the YouTube Partner Program</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={monetized}
            data-on={monetized}
            onClick={() => setMonetized((v) => !v)}
            className="toggle shrink-0"
            aria-label="Monetized"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="alf-description">Description</label>
          <textarea
            id="alf-description"
            className="input min-h-[110px]"
            placeholder="Tell buyers about the channel: content style, audience, growth, why it is being sold…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="alf-analytics">Analytics note</label>
          <input
            id="alf-analytics"
            className="input"
            type="text"
            placeholder="e.g. Last 28 days: 412k views, RPM $3.10"
            value={analyticsNote}
            onChange={(e) => setAnalyticsNote(e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">Short analytics summary shown with the listing.</p>
        </div>
        <div>
          <label className="label" htmlFor="alf-channel-url">Channel URL</label>
          <input
            id="alf-channel-url"
            className="input"
            type="url"
            placeholder="https://www.youtube.com/@yourchannel"
            value={channelUrl}
            onChange={(e) => setChannelUrl(e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">Revealed to verified buyers. Add the real channel link.</p>
        </div>
      </div>

      {/* Artwork */}
      <div className="rounded-2xl border border-slate-200 p-5">
        <h3 className="font-bold text-slate-900">Artwork</h3>
        <p className="mt-1 text-sm text-slate-500">
          Optional. Leave the image URL empty and generated artwork (gradient + channel art) is used instead.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="alf-artwork-url">Artwork image URL</label>
              <input
                id="alf-artwork-url"
                className="input"
                type="url"
                placeholder="https://… (leave empty for generated art)"
                value={artworkUrl}
                onChange={(e) => setArtworkUrl(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-5">
              <div>
                <label className="label" htmlFor="alf-art-from">Gradient start</label>
                <div className="flex items-center gap-2">
                  <input
                    id="alf-art-from"
                    type="color"
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                    value={artworkFrom}
                    onChange={(e) => setArtworkFrom(e.target.value)}
                  />
                  <span className="text-xs font-medium uppercase text-slate-500">{artworkFrom}</span>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="alf-art-to">Gradient end</label>
                <div className="flex items-center gap-2">
                  <input
                    id="alf-art-to"
                    type="color"
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                    value={artworkTo}
                    onChange={(e) => setArtworkTo(e.target.value)}
                  />
                  <span className="text-xs font-medium uppercase text-slate-500">{artworkTo}</span>
                </div>
              </div>
            </div>
          </div>
          <div
            className="flex h-28 w-44 items-center justify-center overflow-hidden rounded-xl text-center text-sm font-bold text-white shadow-sm"
            style={
              artworkUrl.trim()
                ? { backgroundImage: `url(${artworkUrl.trim()})`, backgroundSize: "cover", backgroundPosition: "center" }
                : { backgroundImage: `linear-gradient(135deg, ${artworkFrom}, ${artworkTo})` }
            }
            aria-hidden
          >
            {!artworkUrl.trim() && <span className="px-3">{channelName.trim() || "Channel art"}</span>}
          </div>
        </div>
      </div>

      {/* Advanced metrics */}
      <div className="rounded-2xl border border-slate-200 p-5">
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
        >
          <span>
            <span className="font-bold text-slate-900">Advanced metrics</span>
            <span className="mt-0.5 block text-sm text-slate-500">
              Optional — anything left blank is auto-filled from monthly views and revenue.
            </span>
          </span>
          <span className="text-lg text-slate-400">{showAdvanced ? "−" : "+"}</span>
        </button>
        {showAdvanced && (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {numField("alf-total-views", "Total views", totalViews, setTotalViews, {
              placeholder: `Auto: ${fmtAuto(derived.totalViews)}`,
            })}
            {numField("alf-views48", "Views (48h)", views48h, setViews48h, {
              placeholder: `Auto: ${fmtAuto(derived.views48h)}`,
            })}
            {numField("alf-views28", "Views (28 days)", views28d, setViews28d, {
              placeholder: `Auto: ${fmtAuto(derived.views28d)}`,
            })}
            {numField("alf-views12", "Views (12 months)", views12m, setViews12m, {
              placeholder: `Auto: ${fmtAuto(derived.views12m)}`,
            })}
            {numField("alf-watch90", "Watch time 90d (hours)", watchTime90d, setWatchTime90d, {
              placeholder: `Auto: ${fmtAuto(derived.watchTime90d)}`,
            })}
            {numField("alf-watch12", "Watch time 12m (hours)", watchTime12m, setWatchTime12m, {
              placeholder: `Auto: ${fmtAuto(derived.watchTime12m)}`,
            })}
            {numField("alf-rpm", "RPM (USD / 1k views)", rpm, setRpm, {
              placeholder: `Auto: ${derived.rpm}`,
              step: "0.01",
            })}
            {numField("alf-rev-year", "Revenue last year (USD)", revenueLastYear, setRevenueLastYear, {
              placeholder: `Auto: ${fmtAuto(derived.revenueLastYear)}`,
              step: "0.01",
            })}
            <div>
              <label className="label" htmlFor="alf-content-type">Content type</label>
              <ThemedSelect
                id="alf-content-type"
                className="input"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentType)}
              >
                {contentTypes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="alf-created">Channel creation date</label>
              <input
                id="alf-created"
                className="input"
                type="date"
                value={creationDate}
                onChange={(e) => setCreationDate(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">Blank = auto ({derived.creationDate})</p>
            </div>
            <div>
              <label className="label" htmlFor="alf-upload">Last upload date</label>
              <input
                id="alf-upload"
                className="input"
                type="date"
                value={lastUpload}
                onChange={(e) => setLastUpload(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">Blank = auto ({derived.lastUpload})</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {numField("alf-age-from", "Audience age from", audienceAgeFrom, setAudienceAgeFrom, {
                placeholder: `Auto: ${derived.audienceAgeFrom}`,
              })}
              {numField("alf-age-to", "Audience age to", audienceAgeTo, setAudienceAgeTo, {
                placeholder: `Auto: ${derived.audienceAgeTo}`,
              })}
            </div>
            <div>
              <label className="label" htmlFor="alf-adv-features">Advanced features</label>
              <ThemedSelect
                id="alf-adv-features"
                className="input"
                value={advancedFeatures}
                onChange={(e) => setAdvancedFeatures(e.target.value)}
              >
                <option value="">Auto ({derived.advancedFeatures} of 3)</option>
                <option value="3">3 of 3 enabled</option>
                <option value="2">2 of 3 enabled</option>
                <option value="1">1 of 3 enabled</option>
                <option value="0">None enabled</option>
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="alf-strikes">Strikes</label>
              <ThemedSelect id="alf-strikes" className="input" value={strikes} onChange={(e) => setStrikes(e.target.value)}>
                <option value="">Auto (0)</option>
                <option value="0">0 strikes</option>
                <option value="1">1 strike</option>
                <option value="2">2 strikes</option>
                <option value="3">3 strikes</option>
              </ThemedSelect>
            </div>
          </div>
        )}
      </div>

      {/* Trust & promotion toggles */}
      <div>
        <h3 className="font-bold text-slate-900">Badges &amp; promotions</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {toggleRow("Instant Buy", "Pre-verified — buyers can purchase instantly", instant, setInstant)}
          {toggleRow("Verified", "Due-diligence report completed", verified, setVerified)}
          {toggleRow("Featured", "Starred in featured placements", featured, setFeatured)}
          {toggleRow(
            "Recommended (Be in Top)",
            `Top placement for ${RECOMMENDED_DAYS} days`,
            recommended,
            setRecommended,
            editing && initial ? initial.recommendedUntil : null
          )}
          {toggleRow(
            "Pin (MAX FIRE)",
            `Pinned above all listings for ${PINNED_DAYS} days`,
            pinned,
            setPinned,
            editing && initial ? initial.pinnedUntil : null
          )}
          {toggleRow(
            "Good Price badge",
            `Good Price badge for ${GOOD_PRICE_DAYS} days`,
            goodPrice,
            setGoodPrice,
            editing && initial ? initial.goodPriceUntil : null
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary !px-8 !py-3">
          {editing ? "Save changes" : status === "live" ? "Add channel — publish live" : "Add channel"}
        </button>
        <button type="button" className="btn-secondary !px-6 !py-3" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
