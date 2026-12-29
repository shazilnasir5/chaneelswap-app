"use client";

import { VerifiedSeal } from "@/components/VerifiedSeal";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ChannelArt from "@/components/ChannelArt";
import ChannelCard, { MonetizedIcon } from "@/components/ChannelCard";
import FaqAccordion from "@/components/FaqAccordion";
import {
  calculateFee,
  formatSubs,
  formatUsd,
  siteConfig,
  sortListings,
} from "@/lib/config";
import type { Listing } from "@/lib/types";
import {
  Breadcrumb,
  HeartButton,
  Stars,
  fmtCompact,
  fmtDate,
  fmtNum,
  isInstant,
  sellerBadges,
  sellerHref,
  sellerRating,
} from "../../buy/ui";

function fmtPosted(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${mm}/${dd}/${d.getFullYear()}`;
}

function InfoRow({ label, mobileLabel, value }: { label: string; mobileLabel?: string; value: React.ReactNode }) {
  return (
    <p className="flex items-baseline justify-start gap-1 py-[3px] text-[13.5px] leading-[19px] dv:block dv:py-[3px] dv:text-[13px] dv:leading-6">
      <span className="min-w-0 truncate text-app-muted">
        <span>{label}: </span>
      </span>
      <span className="shrink-0 text-left font-semibold text-app-text dv:text-left">{value}</span>
    </p>
  );
}

function ScreenshotArt({ listing, index }: { listing: Listing; index: number }) {
  const url = listing.screenshotUrls?.[index];
  const [failed, setFailed] = useState(false);
  if (!url) return null;
  if (url && !failed) {
    return (
      // Real seller screenshot / channel thumbnail — never generated graph artwork.
      // Empty alt + onError fallback: a 404 must never show an alt-text box.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" onError={() => setFailed(true)} className="h-full w-full object-contain" />
    );
  }
  return null;
}

export default function ChannelDetailPage({ params }: { params: { id: string } }) {
  const store = useStore();
  const { db, user, listingById, userById, createDeal, requestDueDiligence } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [buyError, setBuyError] = useState("");

  const listing = listingById(params.id);
  const seller = listing ? userById(listing.sellerId) : undefined;
  const screenshotUrls = listing?.screenshotUrls?.filter(Boolean) ?? [];

  const otherFromSeller = useMemo(() => {
    if (!listing) return [];
    return sortListings(db.listings.filter((l) => l.sellerId === listing.sellerId && l.id !== listing.id && l.status === "live"));
  }, [db.listings, listing]);

  const related = useMemo(() => {
    if (!listing) return [];
    const live = db.listings.filter((l) => l.id !== listing.id && l.status === "live");
    const sameNiche = sortListings(live.filter((l) => l.niche === listing.niche));
    const rest = sortListings(live.filter((l) => l.niche !== listing.niche));
    return [...sameNiche, ...rest].slice(0, 8);
  }, [db.listings, listing]);

  if (!listing) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 dv:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Channel not found</h1>
          <p className="mt-2 text-sm text-app-muted">This listing may have been removed or the link is incorrect.</p>
          <Link href="/listings" className="btn-primary mt-5">
            Browse channels
          </Link>
        </div>
      </div>
    );
  }

  const l = listing;
  const instant = isInstant(l);
  const isSeller = user !== null && user.id === l.sellerId;
  const isSold = l.status === "sold";
  const rating = sellerRating(db, seller);
  const badges = sellerBadges(seller);

  const fee = calculateFee(l.price, {
    tiers: db.settings.feeTiers,
    minFee: db.settings.minFee,
  });

  function handleBuy() {
    setBuyError("");
    if (!user) {
      openAuth("signin");
      return;
    }
    if (isSeller) {
      toast("This is your own listing", "info");
      return;
    }
    const deal = createDeal(l.id, { type: instant ? "instant" : "standard" });
    if (!deal) {
      setBuyError("We could not start this deal. Please try again in a moment.");
      return;
    }
    router.push(`/deals/${deal.id}`);
  }

  function handleTextSeller() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (isSeller) {
      toast("This is your own listing", "info");
      return;
    }
    const existing = db.deals.find(
      (d) => d.listingId === l.id && d.buyerId === user.id && !["completed", "cancelled", "refunded"].includes(d.status)
    );
    if (existing) {
      router.push(`/chats/${existing.id}`);
      return;
    }
    const deal = createDeal(l.id, { type: "standard" });
    if (deal) router.push(`/chats/${deal.id}`);
    else toast("Could not open the deal chat. Please try again.", "error");
  }

  function handleDueDiligence() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    const result = requestDueDiligence(l.id);
    if (result.ok) {
      toast(
        result.request?.free
          ? "Due diligence requested — free for this listing. Report within 24 hours."
          : "Due diligence requested. Report within 24 hours.",
        "success"
      );
    } else {
      toast(result.error ?? "Could not request the report.", "error");
    }
  }

  const contentTypeLabel = l.contentType === "Shorts" ? "Shorts Videos" : l.contentType === "Long" ? "Long Videos" : "Mixed Videos";

  const dash = (n: number) => (n > 0 ? fmtNum(n) : "—");
  const generalLeft: { label: string; mobileLabel?: string; value: React.ReactNode }[] = [
    { label: "Subscribers", value: formatSubs(l.subscribers) },
    { label: "Content Type", mobileLabel: "Type", value: contentTypeLabel },
    { label: "Language", value: l.language },
    { label: "Country", value: l.country },
    {
      label: "Monetized",
      value: (
        <span className="inline-flex items-center gap-1.5">
          <MonetizedIcon monetized={l.monetized} />
          {l.monetized ? "Yes" : "No"}
        </span>
      ),
    },
  ];
  const generalRight: { label: string; mobileLabel?: string; value: React.ReactNode }[] = [
    { label: "Gender of viewers", mobileLabel: "Gender", value: "—" },
    { label: "Age of viewers", mobileLabel: "Age", value: `${l.audienceAgeFrom}–${l.audienceAgeTo}` },
    { label: "Last upload date", mobileLabel: "Last upload", value: fmtDate(l.lastUpload) },
    { label: "Channel creation year", mobileLabel: "Created", value: String(l.creationYear) },
    { label: "Advanced features enabled", mobileLabel: "Adv. features", value: String(l.advancedFeatures) },
  ];
  const metrics: { label: string; mobileLabel?: string; value: string }[] = [
    { label: "RPM", value: l.rpm > 0 ? `$${l.rpm % 1 === 0 ? l.rpm : l.rpm.toFixed(2)}` : "—" },
    { label: "Revenue Monthly", mobileLabel: "Revenue/mo", value: l.monthlyRevenue > 0 ? formatUsd(l.monthlyRevenue) : "—" },
    { label: "Revenue last year", mobileLabel: "Revenue 1y", value: l.revenueLastYear > 0 ? formatUsd(l.revenueLastYear) : "—" },
    { label: "Views Last 48h", mobileLabel: "Views 48h", value: dash(l.views48h) },
    { label: "Views Last 28 days", mobileLabel: "Views 28d", value: dash(l.views28d) },
    { label: "Views Last Year", mobileLabel: "Views 1y", value: dash(l.views12m) },
    { label: "Watch time (hours) last 90 days", mobileLabel: "Watch time 90d", value: l.watchTime90d > 0 ? fmtNum(l.watchTime90d) : "—" },
    { label: "Watch time (hours) last year", mobileLabel: "Watch time 1y", value: l.watchTime12m > 0 ? fmtNum(l.watchTime12m) : "—" },
  ];

  const sellerCard = seller ? (
    <div className="card !rounded-2xl p-[18px] dv:p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-lg font-extrabold text-white">
          {seller.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link href={sellerHref(seller)} className="truncate text-[15px] font-bold dv:text-[17px] text-app-text hover:text-app-accentText">
              {seller.name}
            </Link>
            {(seller.kycStatus === "approved" || badges.length > 0) && <VerifiedSeal className="h-4 w-4 shrink-0" />}
            {seller.online && (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-green-500">
                <span className="h-2 w-2 rounded-full bg-green-500" /> Online
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <Stars value={rating.score} className="text-sm" />
            <span className="text-sm font-bold text-app-text">{rating.score > 0 ? rating.score.toFixed(1) : "New"}</span>
            <span className="text-sm text-app-muted">({rating.count})</span>
          </div>
        </div>
      </div>
      {badges.length > 0 && (
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <span key={b.label} className="badge bg-app-secondaryBg text-app-accentText !rounded-md !px-2 !py-1 !text-[11px] dv:bg-[var(--tag-bg)] dv:text-[var(--tag-text)]">
              {b.label}
            </span>
          ))}
        </div>
      )}
      <button type="button" onClick={handleTextSeller} className="btn-outline mt-3.5 h-11 w-full !rounded-lg !border-app-border !py-2 !text-sm !text-app-text dv:h-auto dv:!text-[13px]">
        Text Seller
      </button>
    </div>
  ) : null;

  const buyLabel = isSold ? (
    "Sold"
  ) : instant ? (
    <>
      ⚡ Instant Buy&nbsp;{formatUsd(l.price)}
    </>
  ) : (
    `Buy ${formatUsd(l.price)}`
  );

  const feeLine = (
    <p className="text-[11px] leading-4 text-app-muted dv:leading-[18px]">
      Escrow fee ({fee.rate}%): <strong className="text-app-text">{formatUsd(fee.fee)}</strong>
      {" · "}You pay: <strong className="text-app-text">{formatUsd(fee.buyerTotal)}</strong>
      <span className="block dv:inline">
        <span className="hidden dv:inline">{" · "}</span>
        Seller receives: <strong className="text-app-text">{formatUsd(fee.sellerReceives)}</strong>
        {" · "}
        <span className="dv:hidden">Paid by buyer</span>
        <span className="hidden dv:inline">Paid by buyer (on top of price)</span>{" "}
        <Link href="/fees" className="link whitespace-nowrap font-semibold">How fees work →</Link>
      </span>
    </p>
  );

  const instantNote = instant ? (
    <p className="mt-2 flex items-center gap-1.5 whitespace-nowrap text-[11px] leading-4 text-app-text dv:mt-2.5 dv:items-start dv:whitespace-normal dv:text-[13px] dv:leading-5">
      <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0 text-app-accentText dv:mt-0.5 dv:h-3.5 dv:w-3.5" fill="currentColor" aria-hidden>
        <path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" />
      </svg>
      <span className="dv:hidden">Instant access — get the channel within 5 minutes.</span>
      <span className="hidden dv:inline">This channel can be bought instantly. Get access to the channel within 5 minutes.</span>
    </p>
  ) : null;

  const showSellerOthers = otherFromSeller.length > 0;
  const fallbackOthers = !showSellerOthers ? related.slice(0, 4) : [];

  return (
    <div className="mx-auto max-w-site px-5 pb-3 pt-[18px] dv:px-6 dv:py-6">
      {/* Back + breadcrumb */}
      <div className="[&_nav]:gap-1.5 [&_nav]:text-[14px] [&_nav]:leading-[20px] dv:[&_nav]:text-sm">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: l.channelName }]} />
      </div>


      <div className="mt-3 grid grid-cols-1 items-start gap-4 dv:mt-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
        {/* ---------- Main card ---------- */}
        <div className="min-w-0 dv:rounded-2xl dv:border dv:border-app-border dv:bg-app-surface dv:p-8 dv:shadow-[var(--shadow)]">
          {/* Mobile top row: views/posted + Reveal (reference mobile, no card) */}
          <div className="mb-3 flex items-start justify-between gap-3 dv:hidden">
            <p className="flex max-w-[175px] items-start gap-1.5 text-[13px] leading-[18px] text-app-muted">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-app-accentText" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {fmtCompact(l.totalViews)} • Posted {fmtPosted(l.createdAt)}
            </p>
            <button type="button" onClick={() => setVerifyOpen(true)} className="flex h-8 shrink-0 items-center whitespace-nowrap rounded-[10px] bg-app-secondaryBg px-3.5 text-[14px] font-normal text-app-accentText">
              Reveal Channel Link
            </button>
          </div>
          {/* Artwork + title (reference card header, all widths) */}
          <div className="flex items-start gap-3 dv:gap-6">
            <div className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-lg dv:aspect-[16/10] dv:h-auto dv:w-[38%] dv:max-w-[300px] dv:rounded-xl">
              <ChannelArt seed={l.artworkSeed || l.id} title={l.channelName} className="h-full w-full" imageUrl={l.artworkUrl} />
              <span className="absolute bottom-1.5 left-1.5 flex h-5 w-7 items-center justify-center rounded bg-[#FF0000] dv:bottom-2 dv:left-2 dv:h-6 dv:w-9 dv:rounded-md" aria-hidden>
                <svg viewBox="0 0 24 24" className="h-3 w-3 fill-white dv:h-3.5 dv:w-3.5"><path d="M8 5v14l11-7z" /></svg>
              </span>
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="hidden items-center gap-1.5 text-[11px] text-app-muted dv:flex dv:text-[13px]">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-app-muted dv:h-4 dv:w-4 dv:text-app-accentText" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {fmtCompact(l.totalViews)} • Posted {fmtPosted(l.createdAt)}
              </p>
              <div className="mt-1 flex flex-nowrap items-center gap-x-2 gap-y-1 dv:mt-1.5 dv:flex-wrap dv:gap-x-3">
                <h1 className="min-w-0 truncate text-[20px] font-semibold leading-[20px] tracking-tight text-app-text dv:overflow-visible dv:whitespace-normal dv:text-[21.19px] dv:leading-[21px] dv:font-semibold">{l.channelName}</h1>
                <button
                  type="button"
                  onClick={() => setVerifyOpen(true)}
                  className="hidden shrink-0 whitespace-nowrap rounded-[10px] bg-app-secondaryBg px-2 py-1 text-[10px] font-normal text-app-accentText transition hover:brightness-105 dv:inline-flex dv:h-[28px] dv:w-[119px] dv:items-center dv:justify-center dv:px-0 dv:py-0 dv:text-[10.59px]"
                >
                  Reveal Channel Link
                </button>
              </div>
              <p className="mt-0.5 text-xs text-app-muted dv:mt-1 dv:text-sm">
                {formatSubs(l.subscribers)} followers • {l.niche}
              </p>
              <span className="mt-1.5 inline-block rounded-md border border-app-border bg-app-surface px-2.5 py-0.5 text-[11px] font-medium text-app-text dv:mt-2.5 dv:rounded-lg dv:px-3.5 dv:py-1.5 dv:text-sm">
                {l.language}
              </span>
              <div className="hidden dv:block">
                <div className="mt-4 flex items-center gap-2.5">
                  <button type="button" onClick={handleBuy} disabled={isSold} className="btn-primary whitespace-nowrap !rounded-[10px] !px-6 !py-2.5 !text-sm">
                    {buyLabel}
                  </button>
                  <HeartButton id={l.id} className="!h-[42px] w-[46px] shrink-0 !rounded-[10px]" />
                </div>
                {instantNote}
                <div className="mt-2">{feeLine}</div>
              </div>
            </div>
          </div>

          {/* Mobile seller row (reference mobile: name + Online + stars, no seller card) */}
          {seller && (
            <div className="mt-3 dv:hidden">
              <div className="flex items-center gap-2">
                <Link href={sellerHref(seller)} className="text-[15px] font-bold text-app-text">{seller.name}</Link>
                {(seller.kycStatus === "approved" || badges.length > 0) && <VerifiedSeal className="h-4 w-4 shrink-0" />}
                {seller.online && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-green-500">
                    <span className="h-2 w-2 rounded-full bg-green-500" /> Online
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Stars value={rating.score} className="text-sm" />
                <span className="text-sm font-bold text-app-text">{rating.score > 0 ? rating.score.toFixed(1) : "New"}</span>
                <span className="text-sm text-app-muted">({rating.count})</span>
              </div>
            </div>
          )}

          {/* Screenshots: mobile carousel (no borders), sm+ 5-thumb row */}
          {screenshotUrls.length > 0 && (
          <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dv:mt-5 dv:gap-[14px] dv:overflow-visible dv:pb-0">
            {screenshotUrls.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setLightbox(i)}
                className="flex h-[70px] w-[109px] shrink-0 snap-start items-center justify-center overflow-hidden rounded-lg bg-app-surface2 transition hover:-translate-y-0.5 dv:h-[82px] dv:w-[127px] dv:rounded-lg"
                aria-label={`Open screenshot ${i + 1}`}
              >
                <ScreenshotArt listing={l} index={i} />
              </button>
            ))}
          </div>
          )}
          {screenshotUrls.length > 1 && (
          <div className="mt-3 flex items-center justify-center gap-1.5 dv:hidden" aria-hidden>
            {screenshotUrls.map((_, i) => (
              <span key={i} className={`h-1 rounded-full ${i === 0 ? "w-9 bg-[#2952FF]" : "w-9 bg-app-muted/30"}`} />
            ))}
          </div>
          )}

          {/* Mobile buy row: Buy + Text Seller + heart, full card width */}
          <div className="mt-5 dv:hidden">
            <div className="grid grid-cols-[159fr_143fr_40px] items-center gap-1">
              <button type="button" onClick={handleBuy} disabled={isSold} className="btn-primary h-10 min-w-0 whitespace-nowrap !rounded-[12px] !px-2 !py-0 !text-[14px] !font-semibold">
                {buyLabel}
              </button>
              <button type="button" onClick={handleTextSeller} className="flex h-10 min-w-0 items-center justify-center whitespace-nowrap rounded-[12px] bg-app-secondaryBg px-2 text-[14px] font-semibold text-app-accentText transition hover:brightness-105">
                Text Seller
              </button>
              <HeartButton id={l.id} className="!h-10 w-10 shrink-0 !rounded-[12px]" />
            </div>
            {instantNote}
            <div className="mt-1.5">{feeLine}</div>
          </div>


          {buyError && (
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-[#3A1A1A] dark:text-[#FF8A80]">
              {buyError}
            </p>
          )}
          {isSeller && (
            <p className="mt-3 text-sm text-app-muted">
              This is your listing. Manage it from <Link href="/my-listings" className="link font-semibold">My Listings</Link>.
            </p>
          )}

          {/* General Info + Metrics */}
          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 md:gap-x-8 dv:mt-8 dv:grid-cols-3">
            <div>
              <h2 className="text-[20px] font-semibold leading-[20px] tracking-tight text-app-text dv:text-[21.19px] dv:leading-[21px] dv:font-semibold">General Info</h2>
              <div className="mt-2">
                {generalLeft.map((g) => (
                  <InfoRow key={g.label} label={g.label} mobileLabel={g.mobileLabel} value={g.value} />
                ))}
                <div className="dv:hidden">
                  {generalRight.map((g) => (
                    <InfoRow key={g.label} label={g.label} mobileLabel={g.mobileLabel} value={g.value} />
                  ))}
                </div>
              </div>
            </div>
            <div className="hidden dv:block">
              <h2 className="invisible text-[21.19px] font-semibold leading-[21px]" aria-hidden>General Info</h2>
              <div className="mt-2">
                {generalRight.map((g) => (
                  <InfoRow key={g.label} label={g.label} mobileLabel={g.mobileLabel} value={g.value} />
                ))}
              </div>
            </div>
            <div className="mt-7 md:mt-0">
              <h2 className="text-[20px] font-semibold leading-[20px] tracking-tight text-app-text dv:text-[21.19px] dv:leading-[21px] dv:font-semibold">Metrics</h2>
              <div className="mt-2">
                {metrics.map((m) => (
                  <InfoRow key={m.label} label={m.label} mobileLabel={m.mobileLabel} value={m.value} />
                ))}
              </div>
            </div>
          </div>

          {/* Description */}
          <h2 className="mt-7 text-[24px] font-semibold leading-[24px] tracking-tight text-app-text dv:mt-8 dv:text-[21.19px] dv:leading-[21px]">Description</h2>
          <div className="mt-2">
            <p className="whitespace-pre-line text-sm leading-6 text-app-text/90 dv:text-[15px] dv:leading-7">{l.description}</p>
            {l.analyticsNote && <p className="mt-3 text-sm text-app-muted">{l.analyticsNote}</p>}
          </div>
        </div>

        {/* ---------- Sidebar (desktop) / seller card (mobile) ---------- */}
        <aside className="space-y-4 dv:max-w-[380px] lg:max-w-none">
          <div className="hidden dv:block">{sellerCard}</div>
          <Link href="/tools/channel-price-calculator" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2952FF] px-5 text-[14px] font-bold text-white transition hover:brightness-110 dv:h-[42px] dv:rounded-[14px] dv:py-0 dv:[background-image:linear-gradient(135deg,#125af6_0%,#0f4de2_55%,#0b3ac3_100%)]">
            Channel Price Calculator
          </Link>
          {!l.verified && (
            <button type="button" onClick={handleDueDiligence} className="btn-outline w-full !py-2.5">
              Request due diligence report{l.monetized && l.price >= siteConfig.dueDiligenceFreeMinPrice ? " (free)" : ` (${formatUsd(siteConfig.dueDiligencePrice)})`}
            </button>
          )}
          <div className="hidden pt-2 dv:block">
            <h2 className="text-[20px] font-semibold leading-[20px] tracking-tight text-app-text dv:text-[21.19px] dv:leading-[21px]">Other channels from this Seller</h2>
            {showSellerOthers && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
                {otherFromSeller.slice(0, 4).map((o) => (
                  <ChannelCard key={o.id} listing={o} />
                ))}
              </div>
            )}
          </div>
          {fallbackOthers.length > 0 && (
            <div className="hidden pt-2">
              <h2 className="text-xl font-semibold tracking-tight text-app-text">Other channels you may like</h2>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
                {fallbackOthers.map((o) => (
                  <ChannelCard key={o.id} listing={o} />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-10 dv:mt-14">
          <h2 className="text-[24px] font-semibold leading-[24px] tracking-tight text-app-text dv:text-[26.49px] dv:leading-[26px]">Related Products</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 dv:mt-5 dv:gap-5 dv:grid-cols-4">
            {related.map((r, i) => (
              <div key={r.id} className="contents">
                <ChannelCard listing={r} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="mt-10 dv:mt-14">
        <h2 className="text-[24px] font-semibold leading-[24px] tracking-tight text-app-text dv:text-[21.19px] dv:leading-[21px]">Frequently Asked Questions</h2>
        <div className="mt-4 [&_button]:min-h-[88px] [&_button_.faq-q]:text-[18px] [&_button_.faq-q]:font-semibold dv:mt-5 dv:[&_button]:min-h-0 dv:[&_button_.faq-q]:text-[15px]">
          <FaqAccordion
            items={[
              {
                q: "Is it safe to buy a YouTube channel on ChaneelSwap?",
                a: "Yes. Your payment is held in escrow and only released after the transfer completes and you confirm full ownership. An agent supervises every step, and you inspect the channel with manager access before anything is final.",
              },
              {
                q: "How does the YouTube channel transfer process work?",
                a: "The seller invites our escrow agent as channel owner, you receive manager access for inspection, and after the 7-day ownership window primary ownership moves to you and the seller's access is removed.",
              },
              {
                q: "What is included when I buy a YouTube channel?",
                a: "Full primary ownership of the Brand Account channel, including its content, subscribers and history. After a deal starts, the seller shares full analytics screenshots in the deal chat so you can verify everything live.",
              },
              {
                q: "How is the price of a YouTube channel calculated?",
                a: "Price reflects subscribers, monthly revenue, views, niche, audience geography and growth trend. Use our Channel Price Calculator for an instant estimate based on the channel's numbers.",
              },
              {
                q: "What happens if the channel transfer fails?",
                a: "Raise it in the deal chat. Our agent reviews the evidence, can pause the transfer, and refunds are returned to your balance when a claim is upheld. The seller is only paid after you confirm ownership.",
              },
            ]}
          />
        </div>
      </section>

      {/* Verify modal */}
      {verifyOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Verify to reveal channel link">
          <button aria-label="Close" onClick={() => setVerifyOpen(false)} className="fade-enter absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="pop-enter relative w-full max-w-md rounded-2xl border border-app-border bg-app-surface p-6 shadow-2xl">
            <button
              onClick={() => setVerifyOpen(false)}
              aria-label="Close dialog"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#2952FF] text-white transition hover:brightness-110"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <h2 className="text-xl font-bold text-app-text">Verify to reveal</h2>
            <p className="mt-2 text-sm leading-6 text-app-muted">
              Channel links are shown to signed-in members to keep sellers protected from scraping and spam.{" "}
              {user ? "You are signed in — continue to the channel below." : "Sign in first, then come back to reveal the link."}
            </p>
            {user ? (
              <a href={l.channelUrl} target="_blank" rel="noreferrer" className="btn-primary mt-5 w-full !py-3">
                Go to channel
              </a>
            ) : (
              <button
                type="button"
                className="btn-primary mt-5 w-full !py-3"
                onClick={() => {
                  setVerifyOpen(false);
                  openAuth("signin");
                }}
              >
                Sign in to reveal
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox !== null && screenshotUrls.length > 0 && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Screenshot viewer">
          <button aria-label="Close" onClick={() => setLightbox(null)} className="fade-enter absolute inset-0 bg-black/70 backdrop-blur-sm" />
          <div className="pop-enter relative max-h-[95dvh] w-full max-w-[min(48rem,95vw)]">
            <div className="card flex max-h-[calc(95dvh-3.5rem)] items-center justify-center overflow-hidden bg-app-surface2 p-2 [&_img]:max-h-[calc(95dvh-4.5rem)] [&_img]:max-w-full [&_img]:object-contain">
              <ScreenshotArt listing={l} index={lightbox} />
            </div>
            <div className="mt-3 flex items-center justify-between text-white">
              <button type="button" className="btn-secondary" onClick={() => setLightbox((lightbox + screenshotUrls.length - 1) % screenshotUrls.length)}>
                ← Previous
              </button>
              <span className="text-sm font-semibold">{lightbox + 1} / {screenshotUrls.length}</span>
              <button type="button" className="btn-secondary" onClick={() => setLightbox((lightbox + 1) % screenshotUrls.length)}>
                Next →
              </button>
            </div>
            <button
              onClick={() => setLightbox(null)}
              aria-label="Close viewer"
              className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#2952FF] text-white transition hover:brightness-110 sm:-right-2 sm:-top-2"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
