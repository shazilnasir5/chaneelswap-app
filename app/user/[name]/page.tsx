"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ChannelCard from "@/components/ChannelCard";
import { formatResponseTime, sortListings } from "@/lib/config";
import {
  Breadcrumb,
  Stars,
  fmtDate,
  fmtNum,
  sellerBadges,
  sellerRating,
  sellerSlug,
  slugify,
} from "../../buy/ui";
import { getServiceList } from "../../services/data";
import { ServiceCard } from "../../services/card";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import ThemedSelect from "../../../components/ThemedSelect";

type Tab = "listings" | "services" | "reviews";

export default function SellerProfilePage({ params }: { params: { name: string } }) {
  const store = useStore();
  const { db, reviewsFor, user, createDeal } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("listings");
  const [listingQuery, setListingQuery] = useState("");
  const [listingSort, setListingSort] = useState<"featured" | "newest" | "price-asc" | "price-desc" | "subs">("featured");

  const seller = useMemo(() => {
    const target = slugify(decodeURIComponent(params.name));
    return (
      db.users.find((u) => u.username === decodeURIComponent(params.name)) ??
      db.users.find((u) => sellerSlug(u) === target || slugify(u.name) === target || u.id === params.name)
    );
  }, [db.users, params.name]);

  const listings = useMemo(() => {
    if (!seller) return [];
    let rows = db.listings.filter((l) => l.sellerId === seller.id && l.status === "live");
    if (listingQuery) rows = rows.filter((l) => l.channelName.toLowerCase().includes(listingQuery.toLowerCase()));
    switch (listingSort) {
      case "price-asc": rows = [...rows].sort((a, b) => a.price - b.price); break;
      case "price-desc": rows = [...rows].sort((a, b) => b.price - a.price); break;
      case "subs": rows = [...rows].sort((a, b) => b.subscribers - a.subscribers); break;
      case "newest": rows = [...rows].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)); break;
      default: rows = sortListings(rows);
    }
    return rows;
  }, [db.listings, seller, listingQuery, listingSort]);

  const services = useMemo(() => {
    if (!seller) return [];
    return getServiceList(db).filter((s) => s.sellerId === seller.id);
  }, [db, seller]);

  const reviews = useMemo(() => (seller ? reviewsFor("seller", seller.id) : []), [seller, db.reviews]);

  if (!seller) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Seller not found</h1>
          <p className="mt-2 text-sm text-app-muted">This profile may have been removed or the link is incorrect.</p>
          <Link href="/seller-rating" className="btn-primary mt-5">View top sellers</Link>
        </div>
      </div>
    );
  }

  const rating = sellerRating(db, seller);
  const badges = sellerBadges(seller);
  const joinedYear = new Date(seller.memberSince).getUTCFullYear();
  const relativeActive = seller.online
    ? "Online now"
    : `Active ${fmtDate(seller.lastActive)}`;

  function handleTextUser() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (user.id === seller!.id) {
      toast("This is your own profile", "info");
      return;
    }
    const first = listings[0];
    if (!first) {
      toast("This seller has no live listings to start a deal from.", "info");
      return;
    }
    const existing = db.deals.find(
      (d) => d.listingId === first.id && d.buyerId === user.id && !["completed", "cancelled", "refunded"].includes(d.status)
    );
    if (existing) {
      router.push(`/chats/${existing.id}`);
      return;
    }
    const deal = createDeal(first.id, { type: "standard" });
    if (deal) router.push(`/chats/${deal.id}`);
    else toast("Could not open the deal chat. Please try again.", "error");
  }
  const allListings = db.listings.filter((l) => l.sellerId === seller.id);

  const tiles: { label: string; value: string }[] = [
    { label: "Deals closed", value: fmtNum(seller.dealsClosed) },
    { label: "Channels sold", value: fmtNum(seller.channelsSold) },
    { label: "Services sold", value: fmtNum(seller.servicesSold) },
    { label: "Reviews", value: fmtNum(rating.count) },
    { label: "Member since", value: fmtDate(seller.memberSince) },
    { label: "Avg. response", value: formatResponseTime(seller.avgResponseHours) },
    { label: "On-time delivery", value: `${seller.onTimeDelivery}%` },
    { label: "Last active", value: seller.online ? "Online now" : fmtDate(seller.lastActive) },
  ];

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: seller.name }]} />

      {/* Header card */}
      <div className="mt-6">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-brand-gradient text-3xl font-extrabold text-white sm:h-24 sm:w-24 sm:text-4xl">
              {seller.avatarUrl ? <img src={seller.avatarUrl} alt={`${seller.name} profile`} className="h-full w-full object-contain" /> : seller.name.charAt(0).toUpperCase()}
            </div>
            <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full border-[3px] border-app-surface ${seller.online ? "bg-app-live" : "bg-app-muted"}`} title={seller.online ? "Online" : "Offline"} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-[26px] font-bold tracking-tight text-app-text sm:text-3xl">{seller.name}</h1>
              {seller.kycStatus === "approved" && (
                <VerifiedSeal className="h-6 w-6" label="ID verified" />
              )}
              {seller.online ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-green-500"><span className="h-2.5 w-2.5 rounded-full bg-green-500" /> Online</span>
              ) : (
                <span className="text-sm text-app-muted">Offline</span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Stars value={rating.score} className="text-base" />
              <span className="font-bold text-app-text">{rating.score > 0 ? rating.score.toFixed(1) : "New"}</span>
              <span className="text-app-muted">({rating.count})</span>
              <span className="text-sm text-app-muted">· {seller.country || "Country not set"} · Since {joinedYear || "2026"} · {relativeActive}</span>
            </div>
          </div>
        </div>

        {badges.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {badges.map((b) => (
              <span key={b.label} className="inline-flex items-center gap-1.5 rounded-lg bg-app-secondaryBg px-3 py-1.5 text-sm font-semibold text-app-accentText">{/verified/i.test(b.label) && <VerifiedSeal className="h-4 w-4" />}{b.label}</span>
            ))}
          </div>
        )}

        {seller.description && (
          <div className="card mt-4 p-5 max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none">
            <p className="whitespace-pre-line text-[15px] leading-7 text-app-text/90">{seller.description}</p>
          </div>
        )}

        <button type="button" onClick={handleTextUser} className="btn-primary mt-4 w-full !rounded-xl !py-3.5 !text-base sm:w-auto sm:!px-10">
          Text User
        </button>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-xl bg-app-surface2 px-4 py-3">
              <div className="text-lg font-extrabold text-app-text">{t.value}</div>
              <div className="stat-label mt-0.5">{t.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <h2 className="mt-10 text-[26px] font-bold tracking-tight text-app-text">My Listing</h2>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Seller content">
        {(
          [
            { key: "listings", label: `Channels ${listings.length}` },
            { key: "services", label: `Services ${services.length}` },
            { key: "reviews", label: `Reviews ${reviews.length}` },
          ] as { key: Tab; label: string }[]
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-5 py-2.5 text-[15px] font-semibold transition ${tab === t.key ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white" : "border border-app-border bg-app-surface text-app-text hover:border-app-accent"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "listings" && (
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              className="input !w-auto flex-1 !py-2 sm:max-w-xs"
              placeholder="Search listing"
              value={listingQuery}
              onChange={(e) => setListingQuery(e.target.value)}
              aria-label="Search listings"
            />
            <ThemedSelect className="btn-secondary !w-auto cursor-pointer appearance-none !py-2.5" value={listingSort} onChange={(e) => setListingSort(e.target.value as typeof listingSort)} aria-label="Sort listings">
              <option value="featured">⚙ Filters · Featured</option>
              <option value="newest">Newest first</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="subs">Most subscribers</option>
            </ThemedSelect>
            <span className="text-sm text-app-muted">{allListings.length} total listing{allListings.length === 1 ? "" : "s"}</span>
          </div>
          <div className="mt-5">
            {listings.length === 0 ? (
              listingQuery ? (
                <div className="card p-10 text-center">
                  <p className="font-semibold text-app-text">No channels match your search</p>
                  <p className="mt-1 text-sm text-app-muted">Try a different channel name.</p>
                  <button type="button" className="btn-secondary mt-4" onClick={() => setListingQuery("")}>
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="card p-10 text-center">
                  <p className="font-semibold text-app-text">No channels listed yet</p>
                  <p className="mt-1 text-sm text-app-muted">This seller has no live channel listings right now.</p>
                  <Link href="/listings" className="btn-primary mt-4">Browse all channels</Link>
                </div>
              )
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                  {listings.map((l) => (
                    <ChannelCard key={l.id} listing={l} />
                  ))}
                </div>
                {reviews.length > 0 && (
                  <section className="mt-8">
                    <h2 className="text-[22px] font-bold text-app-text">
                      {rating.score.toFixed(1)} <Stars value={rating.score} /> <span className="ml-2 text-[15px] font-medium text-app-muted">{rating.count} reviews</span>
                    </h2>
                    <div className="mt-4 space-y-3">
                      {reviews.slice(0, 6).map((r) => {
                        const deal = r.dealId ? db.deals.find((d) => d.id === r.dealId) : undefined;
                        const dealListing = deal?.listingId ? db.listings.find((l) => l.id === deal.listingId) : undefined;
                        return (
                          <article key={r.id} className="rounded-2xl border border-app-border bg-app-surface p-5">
                            <div className="flex items-center gap-2">
                              <Stars value={r.rating} />
                              <span className="font-semibold text-app-accentText">{r.authorName}</span>
                              <span className="ml-auto text-xs text-app-muted">{fmtDate(r.createdAt)}</span>
                            </div>
                            {deal && <p className="mt-2 text-sm text-app-muted">{dealListing?.channelName ?? "Completed deal"} · ${deal.price}</p>}
                            {r.text && <p className="mt-2 text-[15px] leading-7 text-app-text/90">{r.text}</p>}
                            {r.tags.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {r.tags.map((tag) => <span key={tag} className="rounded-full bg-app-surface2 px-3 py-1 text-xs text-app-muted">{tag}</span>)}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {tab === "services" && (
        <div className="mt-5">
          {services.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="font-semibold text-app-text">No services yet</p>
              <p className="mt-1 text-sm text-app-muted">This seller has not listed any services.</p>
              <Link href="/services" className="btn-primary mt-4">Browse all services</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {services.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "reviews" && (
        <div className="mt-5 space-y-3">
          {reviews.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="font-semibold text-app-text">No reviews yet</p>
              <p className="mt-1 text-sm text-app-muted">Reviews appear here after completed deals with this seller.</p>
            </div>
          ) : (
            reviews.map((r) => (
              <article key={r.id} className="card p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white">
                    {r.authorName.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-semibold text-app-text">{r.authorName}</span>
                  <Stars value={r.rating} />
                  <span className="text-xs text-app-muted">{fmtDate(r.createdAt)}</span>
                  <span className="badge chip-green">Verified deal</span>
                </div>
                {r.title && <h3 className="mt-2.5 font-semibold text-app-text">{r.title}</h3>}
                <p className="mt-1 text-sm leading-6 text-app-text/90">{r.text}</p>
                {r.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {r.tags.map((t) => (
                      <span key={t} className="chip tag-niche">{t}</span>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
