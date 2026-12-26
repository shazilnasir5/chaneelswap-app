"use client";

import Link from "next/link";
import { artworkForSeed, formatUsd } from "@/lib/config";
import { dealEscrowAmount, dealStatusLabels, dealSubjectName, dealTypeLabels, useStore } from "@/lib/store";
import type { Deal, DealStatus } from "@/lib/types";

export type DealListFilter = "all" | "active" | "completed" | "cancelled";

export function dealMatchesFilter(deal: Deal, filter: DealListFilter): boolean {
  switch (filter) {
    case "completed":
      return deal.status === "completed";
    case "cancelled":
      return deal.status === "cancelled" || deal.status === "refunded";
    case "active":
      return deal.status !== "completed" && deal.status !== "cancelled" && deal.status !== "refunded";
    default:
      return true;
  }
}

export function DealStatusChip({ status }: { status: DealStatus }) {
  switch (status) {
    case "completed":
    case "buyer_confirmed":
    case "service_delivered":
      return <span className="badge chip-green">{dealStatusLabels[status]}</span>;
    case "cancelled":
      return <span className="badge bg-app-surface2 text-app-muted">{dealStatusLabels[status]}</span>;
    case "refunded":
      return <span className="badge chip-red">{dealStatusLabels[status]}</span>;
    default:
      return <span className="badge bg-app-secondaryBg text-app-accentText">{dealStatusLabels[status]}</span>;
  }
}

export function DealTypeChip({ deal }: { deal: Deal }) {
  switch (deal.type) {
    case "instant":
      return <span className="badge badge-instant">Instant Buy</span>;
    case "fee_only":
      return <span className="badge bg-app-secondaryBg text-app-accentText">Fee-only escrow</span>;
    case "service":
      return <span className="badge chip-yellow">Service order</span>;
    default:
      return <span className="badge tag-niche">Channel deal</span>;
  }
}

/** Round avatar with the person's initial over a deterministic gradient. */
export function AvatarCircle({
  name,
  seed,
  className = "h-11 w-11 text-base",
}: {
  name: string;
  seed: string;
  className?: string;
}) {
  const art = artworkForSeed(seed);
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${art.from} 0%, ${art.to} 100%)` }}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Shared deals list — used by the Deals tab in Chats and the /deals page.
 * Mobile: full-width rows like the reference; desktop: cards.
 */
export default function DealsList({ filter = "all" }: { filter?: DealListFilter }) {
  const { user, db, userById } = useStore();
  if (!user) return null;

  const deals = (user.role === "admin" ? db.deals : db.deals.filter((d) => d.buyerId === user.id || d.sellerId === user.id))
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (deals.length === 0) {
    return (
      <div className="card mx-4 p-8 text-center md:mx-0 md:p-10">
        <h2 className="text-lg font-bold text-app-text">No deals yet</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-app-muted">
          {user.role === "seller"
            ? "When a buyer starts a deal for one of your channels or services, it will appear here for you to accept or decline."
            : "When you buy a channel or order a service, your escrow-protected deal will appear here so you can follow every step."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/listings" className="btn-primary">
            Browse channels
          </Link>
          {user.role === "seller" && (
            <Link href="/sell" className="btn-secondary">
              List a channel
            </Link>
          )}
        </div>
      </div>
    );
  }

  const visible = deals.filter((d) => dealMatchesFilter(d, filter));
  if (visible.length === 0) {
    return <p className="py-10 text-center text-sm text-app-muted">No deals in this tab yet.</p>;
  }

  return (
    <div className="divide-y divide-app-border border-y border-app-border bg-app-surface md:divide-y-0 md:border-0 md:bg-transparent">
      {visible.map((deal) => {
        const buyer = userById(deal.buyerId);
        const seller = userById(deal.sellerId);
        const isAdmin = user.role === "admin";
        const counterpart = deal.buyerId === user.id ? seller : buyer;
        const counterpartName = isAdmin
          ? `${buyer?.name ?? "Buyer"} → ${seller?.name ?? "Seller"}`
          : deal.buyerId === user.id
            ? `Seller: ${seller?.name ?? "Unknown seller"}`
            : `Buyer: ${buyer?.name ?? "Unknown buyer"}`;
        const avatarName = isAdmin ? (buyer?.name ?? "Buyer") : (counterpart?.name ?? "User");
        const avatarSeed = isAdmin ? (buyer?.avatarSeed ?? deal.buyerId) : (counterpart?.avatarSeed ?? counterpart?.id ?? deal.id);

        return (
          <Link
            key={deal.id}
            href={`/deals/${deal.id}`}
            className="flex items-start gap-3 px-4 py-4 transition hover:bg-app-surface2 md:mb-4 md:rounded-2xl md:border md:border-app-border md:bg-app-surface md:p-5 md:shadow-sm md:last:mb-0 md:hover:shadow-md"
          >
            <AvatarCircle name={avatarName} seed={avatarSeed} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 truncate font-bold text-app-text">{dealSubjectName(db, deal)}</h3>
                <DealTypeChip deal={deal} />
                <DealStatusChip status={deal.status} />
              </div>
              <p className="mt-1 truncate text-sm text-app-muted">{counterpartName}</p>
              <p className="mt-0.5 text-xs text-app-muted">
                {dealTypeLabels[deal.type]} · Started {formatDate(deal.createdAt)}
                <span className="hidden sm:inline"> · Deal {deal.id}</span>
              </p>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-base font-extrabold text-app-text md:text-lg">{formatUsd(deal.price)}</div>
              <div className="mt-0.5 max-w-[150px] text-xs leading-snug text-app-muted md:max-w-none">
                {deal.type === "fee_only"
                  ? `Escrow holds the ${formatUsd(deal.fee)} fee only`
                  : `Escrow ${formatUsd(dealEscrowAmount(deal))} · ${formatUsd(deal.fee)} fee paid by ${deal.feePayer}`}
              </div>
              <span className="mt-2 hidden text-sm font-semibold text-app-accentText md:inline-block">
                Open deal room →
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
