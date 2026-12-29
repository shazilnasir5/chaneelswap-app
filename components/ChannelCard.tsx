"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Listing } from "@/lib/types";
import { formatSubs, formatUsd } from "@/lib/config";
import { useStore } from "@/lib/store";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";
import ChannelArt from "./ChannelArt";
import { VerifiedPill } from "@/components/VerifiedSeal";

/** Listing with the extended fields added in the fix round (all optional-safe). */
export type ListingView = Listing & {
  instant?: boolean;
  verified?: boolean;
  recommendedUntil?: string | null;
  pinnedUntil?: string | null;
  goodPriceUntil?: string | null;
  performanceScore?: number | null;
  artworkSeed?: string;
  views28d?: number;
};

const langCodes: Record<string, string> = {
  English: "EN", Urdu: "UR", Hindi: "HI", Arabic: "AR", Spanish: "ES", Portuguese: "PT",
  German: "DE", French: "FR", Italian: "IT", Russian: "RU", Turkish: "TR", Indonesian: "ID",
  Bengali: "BN", Punjabi: "PA", Tamil: "TA", Telugu: "TE", Korean: "KO", Japanese: "JA",
  Vietnamese: "VI", Thai: "TH", Polish: "PL", Dutch: "NL", Persian: "FA", Pashto: "PS",
  Malay: "MS", Filipino: "FIL", Ukrainian: "UK", Romanian: "RO", Greek: "EL", Czech: "CS",
};

export function langCode(language: string): string {
  return langCodes[language] ?? language.slice(0, 2).toUpperCase();
}

function isActive(until?: string | null): boolean {
  return !!until && new Date(until).getTime() > Date.now();
}

export function ChannelAvatar({ listing, size = "md" }: { listing: Listing; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-20 w-20 text-3xl rounded-2xl" : "h-14 w-14 text-xl rounded-xl";
  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden ${cls}`}>
      <ChannelArt seed={listing.id} title={listing.channelName} className="h-full w-full" imageUrl={listing.artworkUrl} />
    </div>
  );
}

export default function ChannelCard({ listing }: { listing: ListingView }) {
  const store = useStore();
  const { user, createDeal } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();

  const pinned = isActive(listing.pinnedUntil);
  const recommended = !pinned && (isActive(listing.recommendedUntil) || listing.featured);
  const goodPrice = isActive(listing.goodPriceUntil);
  const instant = !!listing.instant;

  const isFav = !!user && store.isFavourite("listing", listing.id);

  function onHeart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    store.toggleFavourite("listing", listing.id);
    toast(isFav ? "Removed from favourites" : "Added to favourites", "success");
  }

  function onBuy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      openAuth("signin");
      return;
    }
    if (user.id === listing.sellerId) {
      toast("This is your own listing", "info");
      return;
    }
    const deal = createDeal(listing.id, { type: instant ? "instant" : "standard" });
    if (deal) router.push(`/deals/${deal.id}`);
    else toast("Could not start this deal. Please try again.", "error");
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-app-border bg-app-surface shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link href={`/channel/${listing.id}`} className="relative block">
        <div className="relative aspect-[167/125] w-full overflow-hidden bg-[#0B1323] sm:aspect-[382/286]">
          {listing.artworkUrl ? (
            <>
              {/* Channel's own logo: blurred cover backdrop + prominent circular logo */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={listing.artworkUrl}
                alt=""
                aria-hidden
                className="h-full w-full scale-110 object-cover opacity-70 blur-[2px] sm:opacity-60 sm:blur-md transition duration-300 group-hover:scale-[1.15]"
                loading="lazy"
              />
              {/* Mobile: channel logo as a top-left artwork overlay */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={listing.artworkUrl}
                alt={`${listing.channelName} logo`}
                className="absolute left-1.5 top-1.5 h-8 w-8 rounded-lg bg-white/90 object-contain p-0.5 shadow-lg ring-1 ring-white/60 sm:hidden"
                loading="lazy"
              />
              <div className="absolute inset-0 hidden items-center justify-center pb-16 sm:flex">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={listing.artworkUrl}
                  alt={`${listing.channelName} logo`}
                  className="h-24 w-24 rounded-full bg-white/90 object-contain p-1 shadow-2xl ring-2 ring-white/70"
                  loading="lazy"
                />
              </div>
            </>
          ) : (
            <ChannelArt
              seed={listing.artworkSeed ?? listing.id}
              title={listing.channelName}
              className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
            />
          )}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t sm:h-2/3 from-black/85 via-black/40 to-transparent" />

          {recommended && (
            <span className="badge-recommended absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[7px] font-extrabold uppercase tracking-wide shadow sm:right-3 sm:top-3 sm:gap-1 sm:rounded-full sm:px-2.5 sm:py-1 sm:text-xs">
              <svg className="h-3 w-3 sm:h-3.5 sm:w-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Recommended
            </span>
          )}
          {pinned && (
            <span
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-[#6FA2FF] shadow"
              title="Pinned by seller (MAX FIRE)"
            >
              <svg className="h-4.5 w-4.5 h-[18px] w-[18px]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M16 3a1 1 0 011 1v3.2l2.2 2.2a1 1 0 01-.7 1.7H13v6.4l1.7 1.7a1 1 0 01-.7 1.7h-4a1 1 0 01-.7-1.7L11 17.5V11H5.5a1 1 0 01-.7-1.7L7 7.2V4a1 1 0 011-1h8z" />
              </svg>
            </span>
          )}

          <div className="absolute inset-x-0 bottom-0 p-1.5 sm:p-3.5">
            <div className="flex flex-wrap items-center gap-0.5 sm:gap-1.5">
              {instant && (
                <span className="badge-instant inline-flex items-center gap-0.5 rounded px-1 py-px text-[8px] font-bold sm:gap-1 sm:rounded-md sm:px-2 sm:py-0.5 sm:text-[11px]">
                  <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
                  Instant
                </span>
              )}
              <span className="inline-flex max-w-[58px] items-center truncate rounded bg-black/45 px-1 py-px text-[8px] font-semibold text-white backdrop-blur-sm sm:max-w-none sm:rounded-md sm:px-2 sm:py-0.5 sm:text-[11px]">
                {listing.niche}
              </span>
              {listing.monetized ? (
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#12B605] text-[8px] font-extrabold text-white sm:h-auto sm:w-auto sm:rounded-md sm:bg-[#16311A]/90 sm:px-2 sm:py-0.5 sm:text-[11px] sm:text-[#5FD655]">
                  $<span className="hidden sm:inline">&nbsp;Monetized</span>
                </span>
              ) : (
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/55 text-[8px] font-extrabold text-white/70 line-through backdrop-blur-sm sm:h-auto sm:w-auto sm:rounded-md sm:bg-black/45 sm:px-2 sm:py-0.5 sm:text-[11px] sm:font-semibold sm:no-underline">
                  $<span className="hidden sm:inline">&nbsp;Non-monetized</span>
                </span>
              )}
              {goodPrice && (
                <span className="inline-flex items-center rounded bg-[#FFEFCC] px-1 py-px text-[8px] font-bold text-[#B54708] sm:rounded-md sm:px-2 sm:py-0.5 sm:text-[11px]">
                  Good price
                </span>
              )}
              {listing.verified && <VerifiedPill />}
            </div>
            <h3 className="mt-1 truncate text-[11px] font-bold leading-tight text-white drop-shadow sm:mt-1.5 sm:text-lg">{listing.channelName}</h3>
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-1.5 sm:p-3.5">
        <div className="flex items-stretch">
          <div className="pr-1.5 sm:pr-3">
            <div className="stat-label !text-[8px] sm:!text-[11px]">Subs</div>
            <div className="text-[11px] font-bold text-app-text sm:text-[15px]">{formatSubs(listing.subscribers)}</div>
          </div>
          <div className="border-l border-app-border px-1.5 sm:px-3">
            <div className="stat-label !text-[8px] sm:!text-[11px]">Lang</div>
            <div className="text-[11px] font-bold text-app-text sm:text-[15px]">{langCode(listing.language)}</div>
          </div>
          {listing.monthlyRevenue > 0 && (
            <div className="border-l border-app-border px-1.5 sm:px-3">
              <div className="stat-label !text-[8px] sm:!text-[11px]">$/mo</div>
              <div className="text-[11px] font-bold text-app-text sm:text-[15px]">{listing.monthlyRevenue.toLocaleString()}</div>
            </div>
          )}
        </div>

        <div className="mt-1.5 flex gap-1 sm:mt-3.5 sm:gap-2">
          <button onClick={onBuy} className="btn-primary h-7 min-w-0 flex-1 whitespace-nowrap !rounded-md !px-0.5 !py-0 !text-[10px] sm:h-auto sm:!rounded-[10px] sm:!px-2 sm:!py-2.5 sm:!text-sm">
            {instant && (
              <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
            )}
            {`Buy ${formatUsd(listing.price)}`}
          </button>
          <button
            onClick={onHeart}
            aria-label={isFav ? "Remove from favourites" : "Add to favourites"}
            className={`heart-btn h-7 w-7 shrink-0 !rounded-md sm:h-[42px] sm:w-[42px] sm:!rounded-[10px] ${isFav ? "active" : ""}`}
          >
            <svg className="h-3.5 w-3.5 sm:h-5 sm:w-5" fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.3 6.3a4.5 4.5 0 016.4 0l1.3 1.3 1.3-1.3a4.5 4.5 0 116.4 6.4L12 20.4l-7.7-7.7a4.5 4.5 0 010-6.4z" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}
