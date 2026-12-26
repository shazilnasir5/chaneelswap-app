"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { formatUsd } from "@/lib/config";
import ChannelArt from "@/components/ChannelArt";
import { HeartButton, Stars, sellerHref } from "../buy/ui";
import { serviceHref, type ServiceX } from "./data";

export function ServiceCard({ service }: { service: ServiceX }) {
  const { userById } = useStore();
  const seller = userById(service.sellerId);
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={serviceHref(service)} className="relative block aspect-[4/3] overflow-hidden">
        <ChannelArt seed={service.artworkSeed || service.id} title={service.title} className="h-full w-full" />
        <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
        <span className="absolute inset-x-0 bottom-0 line-clamp-2 px-2.5 pb-2 text-sm font-bold leading-tight text-white">{service.title}</span>
      </Link>
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <p className="line-clamp-2 min-h-[2.5em] text-xs leading-snug text-app-muted sm:text-sm">{service.excerpt}</p>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
            {(seller?.name ?? "S").charAt(0).toUpperCase()}
          </span>
          {seller ? (
            <Link href={sellerHref(seller)} className="link truncate font-medium">
              {seller.name}
            </Link>
          ) : (
            <span className="truncate font-medium text-app-text">ChaneelSwap seller</span>
          )}
          <Stars value={service.rating} />
          <span className="text-app-muted">
            {service.rating > 0 ? service.rating.toFixed(1) : "New"} ({service.reviewCount})
          </span>
        </div>
        <div className="mt-auto flex items-center gap-2 pt-3">
          <Link href={serviceHref(service)} className="btn-primary h-[35px] flex-1 !rounded-[10.6px] !py-0 !text-[13.24px]">
            Order {formatUsd(service.price)}
          </Link>
          <HeartButton id={service.id} kind="service" className="h-[35px] w-[35px]" />
        </div>
      </div>
    </div>
  );
}
