"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { formatSubs } from "@/lib/config";
import { sortListings } from "@/lib/config";
import ThemedSelect from "../../components/ThemedSelect";
import {
  Breadcrumb,
  Stars,
  fmtNum,
  sellerBadges,
  sellerHref,
} from "../buy/ui";

type Period = "all" | "month";
type SortKey = "rating" | "deals" | "reviews";
const PAGE = 10;

export default function SellerRatingPage() {
  const { db } = useStore();
  const [period, setPeriod] = useState<Period>("all");
  const [sort, setSort] = useState<SortKey>("rating");
  const [shown, setShown] = useState(PAGE);

  const rows = useMemo(() => {
    const sellers = db.users.filter((u) => u.role === "seller");
    const since = period === "month" ? Date.now() - 30 * 24 * 3600 * 1000 : 0;

    const computed = sellers.map((u) => {
      const myReviews = db.reviews.filter(
        (r) =>
          r.targetType === "seller" &&
          r.targetId === u.id &&
          r.status === "published" &&
          (period === "all" || +new Date(r.createdAt) >= since)
      );
      const reviewCount = period === "all" ? Math.max(myReviews.length, u.reviewCount) : myReviews.length;
      const rating = myReviews.length
        ? myReviews.reduce((a, r) => a + r.rating, 0) / myReviews.length
        : period === "all"
          ? u.rating
          : 0;
      const deals =
        period === "all"
          ? u.dealsClosed
          : db.deals.filter(
              (d) => d.sellerId === u.id && d.status === "completed" && +new Date(d.completedAt ?? d.createdAt) >= since
            ).length;
      const listings = sortListings(db.listings.filter((l) => l.sellerId === u.id && l.status === "live"));
      return { user: u, rating: Math.round(rating * 10) / 10, ratingScore: u.ratingScore, reviewCount, deals, listings };
    });

    // Only sellers with completed deals or published reviews are ranked.
    const qualified = computed.filter((r) => r.deals > 0 || r.reviewCount > 0);

    switch (sort) {
      case "deals": qualified.sort((a, b) => b.deals - a.deals || b.ratingScore - a.ratingScore); break;
      case "reviews": qualified.sort((a, b) => b.reviewCount - a.reviewCount || b.ratingScore - a.ratingScore); break;
      default: qualified.sort((a, b) => b.rating - a.rating || b.ratingScore - a.ratingScore);
    }
    return qualified;
  }, [db, period, sort]);

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Top Sellers" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">Top Sellers</h1>
      <p className="mx-auto mt-3 max-w-3xl text-center text-[15px] leading-7 text-app-muted">
        Rankings are built from completed escrow deals and verified buyer reviews. Buying from a highly rated seller
        means a track record you can check before you pay.
      </p>

      <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap">
        <div className="flex gap-2" role="tablist" aria-label="Ranking period">
          {(
            [
              { key: "all", label: "All-time" },
              { key: "month", label: "Last month" },
            ] as { key: Period; label: string }[]
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => { setPeriod(p.key); setShown(PAGE); }}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${period === p.key ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white" : "border border-app-border bg-app-surface text-app-text hover:border-app-accent"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <ThemedSelect
          className="input !w-auto !py-2 sm:ml-auto"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort sellers"
        >
          <option value="rating">Sort: Rating</option>
          <option value="deals">Sort: Deals closed</option>
          <option value="reviews">Sort: Reviews</option>
        </ThemedSelect>
      </div>

      <div className="mt-5 space-y-3">
        {rows.slice(0, shown).map((r, i) => {
          const badges = sellerBadges(r.user);
          return (
            <div key={r.user.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:p-5">
              <div className="flex items-center gap-3">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-extrabold ${i < 3 ? "bg-brand-gradient text-white" : "bg-app-secondaryBg text-app-accentText"}`}>
                {i + 1}
              </div>
              <Link href={sellerHref(r.user)} className="flex min-w-0 items-center gap-3">
                <span className="relative">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-gradient text-lg font-extrabold text-white">
                    {r.user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-app-surface ${r.user.online ? "bg-app-live" : "bg-app-muted"}`} />
                </span>
                <span className="min-w-0">
                  <span className="link block truncate text-base font-bold">{r.user.name}</span>
                  <span className="block text-xs text-app-muted">@{r.user.username} · {r.user.country}</span>
                </span>
              </Link>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold text-app-accentText">{r.rating > 0 ? r.rating.toFixed(1) : "New"}</span>
                <Stars value={r.rating} />
              </div>

              <div className="flex gap-6 border-y border-app-border py-2.5 text-center sm:border-0 sm:py-0">
                <div>
                  <div className="font-bold text-app-text">{fmtNum(r.deals)}</div>
                  <div className="stat-label">Deals</div>
                </div>
                <div>
                  <div className="font-bold text-app-text">{fmtNum(r.reviewCount)}</div>
                  <div className="stat-label">Reviews</div>
                </div>
                <div>
                  <div className="font-bold text-app-text">{fmtNum(r.listings.length)}</div>
                  <div className="stat-label">Listings</div>
                </div>
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {badges.slice(0, 2).map((b) => (
                  <span key={b.label} className={`badge ${b.cls}`}>{b.label}</span>
                ))}
                {r.listings.slice(0, 2).map((l) => (
                  <Link key={l.id} href={`/channel/${l.id}`} className="chip tag-niche max-w-[220px] truncate hover:text-app-accentText" title={l.channelName}>
                    {l.channelName} · {formatSubs(l.subscribers)}
                  </Link>
                ))}
              </div>

              <Link href={sellerHref(r.user)} className="btn-secondary !px-4 !py-2 sm:ml-auto">View profile</Link>
            </div>
          );
        })}
      </div>

      {rows.length === 0 && (
        <div className="card mt-5 p-10 text-center">
          <p className="text-lg font-bold text-app-text">No ranked sellers yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-app-muted">
            Rankings appear as sellers complete their first escrow deals and earn verified reviews. Sell a channel to claim the top spot.
          </p>
          <Link href="/sell" className="btn-primary mt-5">Start selling</Link>
        </div>
      )}

      {shown < rows.length && (
        <div className="mt-8 text-center">
          <button type="button" className="btn-outline !rounded-xl !px-8 !py-3" onClick={() => setShown((v) => v + PAGE)}>
            Show more ({rows.length - shown} remaining)
          </button>
        </div>
      )}

      <section className="panel mt-14 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-app-text">Want to climb this list?</h2>
          <p className="mt-1 text-sm leading-6 text-app-muted">
            Complete deals cleanly, keep analytics fresh, and earn the Verified badge with a due diligence report —
            top sellers also pay the lowest fees.
          </p>
        </div>
        <Link href="/sell" className="btn-primary shrink-0">Start selling</Link>
      </section>
    </div>
  );
}
