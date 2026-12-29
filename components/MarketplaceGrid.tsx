"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import ChannelCard, { type ListingView } from "./ChannelCard";
import FiltersBar, { applyFilters, emptyFilters, type ListingFilters } from "./FiltersBar";
import { useStore } from "@/lib/store";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import ThemedSelect from "./ThemedSelect";

export default function MarketplaceGrid({
  listings,
  initialFilters,
  presetNote,
  batchSize = 8,
  showFilters = true,
  scopeEmpty = false,
  emptyTitle,
  emptyBody,
  mobileHeading,
}: {
  listings: ListingView[];
  initialFilters?: Partial<ListingFilters>;
  presetNote?: string;
  batchSize?: number;
  showFilters?: boolean;
  /** Heading shown on mobile between the filters and the chips (reference order). */
  mobileHeading?: string;
  /** True when the surrounding scope (e.g. a category) has no listings at all. */
  scopeEmpty?: boolean;
  emptyTitle?: string;
  emptyBody?: string;
}) {
  const [filters, setFilters] = useState<ListingFilters>({ ...emptyFilters, ...initialFilters });
  const [visible, setVisible] = useState(batchSize);
  const store = useStore();

  const filtered = useMemo(() => {
    const base = applyFilters(listings, filters);
    if (filters.favOnly && store.user) {
      return base.filter((l) => store.isFavourite("listing", l.id));
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, filters, store.user, store.db.favourites]);
  const shown = filtered.slice(0, visible);

  function update(f: ListingFilters) {
    setFilters(f);
    setVisible(batchSize);
  }

  const chipCls = (active: boolean) =>
    `inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border-0 px-3 py-2.5 text-[16px] font-semibold transition md:h-auto md:gap-1.5 md:border md:px-3.5 md:py-2 md:text-sm lg:h-[38px] lg:gap-[7px] lg:justify-center lg:whitespace-nowrap lg:rounded-full lg:border lg:px-3 lg:py-0 lg:text-[13.5px] lg:font-medium lg:[&>svg]:shrink-0 ${
      active
        ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
        : "border-app-border bg-app-surface text-app-text hover:border-[#2952FF]"
    }`;

  return (
    <div id="marketplace-results">
      {showFilters && <FiltersBar filters={filters} onChange={update} presetNote={presetNote} />}

      {mobileHeading && (
        <h2 className="mt-5 text-[14px] font-medium leading-[20px] tracking-tight text-app-muted md:hidden">{mobileHeading}</h2>
      )}

      {/* Chips row — Featured sort / Instant buy / Verified / Top sellers */}
      <div className={`no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto md:mt-6 md:flex-wrap md:gap-3 lg:flex-nowrap lg:gap-[14px] lg:overflow-visible ${mobileHeading ? "lg:mt-[84px]" : ""}`}>
        {mobileHeading && (
          <h2 className="hidden shrink-0 text-[14.126px] font-medium text-app-muted lg:block">{mobileHeading}</h2>
        )}
        <label className="relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-app-surface py-2.5 pl-3 pr-2 text-[16px] font-semibold text-app-text md:h-auto md:gap-1.5 md:border md:border-app-border md:px-3.5 md:py-2 md:text-sm lg:h-[38px] lg:w-[134px] lg:justify-center lg:rounded-[7px] lg:border-0 lg:px-3 lg:py-0 lg:text-[15px]">
          <svg className="h-5 w-5 text-app-text lg:h-[19px] lg:w-[19px] lg:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 4v13M7 17l-3-3M7 17l3-3M17 20V7M17 7l-3 3M17 7l3 3" />
          </svg>
          <span className="sr-only">Sort channels</span>
          <ThemedSelect
            className="w-auto cursor-pointer appearance-none bg-transparent pr-1 font-normal outline-none md:pr-4"
            value={filters.sort}
            onChange={(e) => update({ ...filters, sort: e.target.value })}
            aria-label="Sort channels"
          >
            <option value="featured">Featured</option>
            <option value="newest">Newest</option>
            <option value="price-desc">Price ↓</option>
            <option value="subs-desc">Subs ↓</option>
            <option value="income-desc">Income ↓</option>
          </ThemedSelect>
        </label>

        <button
          type="button"
          onClick={() => update({ ...filters, instantOnly: !filters.instantOnly })}
          className={`${chipCls(filters.instantOnly)} lg:w-[126px]`}
          aria-pressed={filters.instantOnly}
        >
          <svg className={`h-5 w-5 lg:h-[18px] lg:w-[18px] ${filters.instantOnly ? "text-white" : "text-app-accentText"}`} fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
          Instant buy
        </button>

        <button
          type="button"
          onClick={() => update({ ...filters, verifiedOnly: !filters.verifiedOnly })}
          className={`${chipCls(filters.verifiedOnly)} lg:w-[106px]`}
          aria-pressed={filters.verifiedOnly}
        >
          <VerifiedSeal
            active={filters.verifiedOnly}
            className={`h-[18px] w-[18px] transition-transform duration-300 lg:h-4 lg:w-4 ${filters.verifiedOnly ? "scale-110" : ""}`}
          />
          Verified
        </button>

        <Link href="/seller-rating" className={`${chipCls(false)} lg:ml-auto lg:w-[124px]`}>
          <svg className="h-5 w-5 lg:h-[18px] lg:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinejoin="round" d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" />
          </svg>
          Top sellers
        </Link>
      </div>

      <p className="mt-3 hidden text-sm text-app-muted md:block lg:hidden">
        {filtered.length} channel{filtered.length === 1 ? "" : "s"} found
      </p>

      {shown.length === 0 ? (
        listings.length === 0 || scopeEmpty ? (
          <div className="card mt-4 p-6 text-center sm:p-10 lg:mt-[36px]">
            <p className="text-lg font-bold text-app-text">{emptyTitle ?? "No channels listed yet — be the first to sell"}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-app-muted">
              {emptyBody ?? "The marketplace is ready for its first listings. List your channel for free and reach verified buyers through escrow."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/sell" className="btn-primary">Sell a channel</Link>
              {scopeEmpty && (
                <Link href="/listings" className="btn-secondary">Browse all channels</Link>
              )}
            </div>
          </div>
        ) : filters.favOnly ? (
          <div className="card mt-4 p-10 text-center">
            <p className="text-lg font-bold text-app-text">No favourite channels yet</p>
            <p className="mt-1 text-sm text-app-muted">Tap the heart on any channel to save it here for later.</p>
            <button className="btn-secondary mt-4" onClick={() => update({ ...filters, favOnly: false })}>
              Show all channels
            </button>
          </div>
        ) : (
          <div className="card mt-4 p-10 text-center">
            <p className="text-lg font-bold text-app-text">No channels match your filters</p>
            <p className="mt-1 text-sm text-app-muted">Try widening your price range or clearing a filter or two.</p>
            <button className="btn-secondary mt-4" onClick={() => update({ ...emptyFilters, sort: filters.sort })}>
              Reset filters
            </button>
          </div>
        )
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:gap-6 lg:mt-[36px] lg:grid-cols-4 lg:gap-[21px]">
          {shown.map((l) => (
            <ChannelCard key={l.id} listing={l} />
          ))}
        </div>
      )}

      {visible < filtered.length && (
        <div className="mt-8 text-center lg:mt-[31px]">
          <button className="btn-outline !px-8 !py-3 lg:!h-[35px] lg:!w-[265px] lg:!rounded-[7px] lg:!px-0 lg:!py-0 lg:!text-[12.36px] lg:!font-semibold dark:lg:border-[#2C3F6A] dark:lg:bg-[#17233C] dark:lg:text-[#6FA2FF]" onClick={() => setVisible((v) => v + batchSize)}>
            Show more channels
            <svg className="hidden h-3.5 w-3.5 lg:block" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
          </button>
          <p className="mt-2 text-xs text-app-muted">
            Showing {shown.length} of {filtered.length}
          </p>
        </div>
      )}
    </div>
  );
}
