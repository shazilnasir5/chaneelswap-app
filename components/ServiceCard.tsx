"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";
import ChannelArt from "./ChannelArt";
import { formatUsd } from "@/lib/config";
import { sellerHref } from "@/app/buy/ui";
import { serviceHref, type ServiceX } from "@/app/services/data";

/**
 * Service listing card (services grids).
 * Mobile: artwork with the service title overlaid bottom-left, 2-line
 * excerpt, then seller (avatar + name) on the left and the orange star
 * rating on the right. Heart toggles the service favourite.
 */
export default function ServiceCard({ service }: { service: ServiceX }) {
  const store = useStore();
  const { user, userById } = store;
  const { openAuth } = useAuth();
  const toast = useToast();

  const seller = userById(service.sellerId);
  const isFav = !!user && store.isFavourite("service", service.id);
  const href = serviceHref(service);

  function onHeart(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    store.toggleFavourite("service", service.id);
    toast(isFav ? "Removed from favourites" : "Added to favourites", "success");
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-app-border bg-app-surface shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link href={href} className="relative block">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0B1323] sm:aspect-[382/286]">
          <ChannelArt
            seed={service.artworkSeed || service.id}
            title={service.title}
            className="h-full w-full transition duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
          <span className="absolute inset-x-0 bottom-0 line-clamp-2 px-2.5 pb-2 text-sm font-bold leading-tight text-white sm:px-3 sm:text-base">
            {service.title}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <p className="line-clamp-2 min-h-[2.5em] text-xs leading-snug text-app-muted sm:text-sm">{service.excerpt}</p>

        <div className="mt-2 flex items-center gap-1.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full">
            <ChannelArt
              seed={seller?.avatarSeed || service.sellerId}
              title={seller?.name ?? "Seller"}
              className="h-full w-full"
            />
          </span>
          {seller ? (
            <Link href={sellerHref(seller)} className="min-w-0 flex-1 truncate text-xs font-semibold text-app-text hover:text-app-accentText sm:text-sm">
              {seller.name}
            </Link>
          ) : (
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-app-text sm:text-sm">ChaneelSwap seller</span>
          )}
          {service.rating > 0 ? (
            <span className="flex shrink-0 items-center gap-1 text-xs text-app-text sm:text-sm">
              <svg viewBox="0 0 20 20" className="star h-3.5 w-3.5" fill="currentColor" aria-hidden>
                <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
              </svg>
              <span className="font-semibold">{service.rating.toFixed(1)}</span>
              <span className="text-app-muted">({service.reviewCount})</span>
            </span>
          ) : (
            <span className="shrink-0 text-xs font-medium text-app-muted">New</span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-3">
          <Link href={href} className="btn-primary h-[35px] flex-1 !rounded-[10.6px] !py-0 !text-[13.24px]">
            Order {formatUsd(service.price)}
          </Link>
          <button
            type="button"
            onClick={onHeart}
            aria-label={isFav ? "Remove from favourites" : "Add to favourites"}
            aria-pressed={isFav}
            className="flex h-[35px] w-[35px] shrink-0 items-center justify-center rounded-[10px] border border-app-border text-app-accentText transition hover:border-app-accent"
          >
            <svg className={`h-4 w-4 ${isFav ? "fill-[#FF4D6D] text-[#FF4D6D]" : ""}`} fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.3 5.3a4.5 4.5 0 016.4 0l1.3 1.3 1.3-1.3a4.5 4.5 0 116.4 6.4L12 19.4l-7.7-7.7a4.5 4.5 0 010-6.4z" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}
