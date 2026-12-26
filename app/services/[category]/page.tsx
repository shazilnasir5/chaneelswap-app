"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_CARDS } from "@/lib/config";
import { Breadcrumb, slugify } from "../../buy/ui";
import ServiceCard from "@/components/ServiceCard";
import { getServiceList, type ServiceX } from "../data";
import ThemedSelect from "../../../components/ThemedSelect";

type SortKey = "popular" | "newest" | "price-asc" | "price-desc" | "rating";

const PAGE_SIZE = 8;

function sortServices(rows: ServiceX[], sort: SortKey): ServiceX[] {
  const copy = [...rows];
  switch (sort) {
    case "newest":
      return copy.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    case "price-asc":
      return copy.sort((a, b) => a.price - b.price);
    case "price-desc":
      return copy.sort((a, b) => b.price - a.price);
    case "rating":
      return copy.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    default:
      return copy.sort((a, b) => b.deals - a.deals || b.rating - a.rating);
  }
}

/**
 * Category page: /services/[category] where [category] is the slugified
 * category name (slugify: lowercase, non-alphanumerics -> "-", e.g.
 * "Appeals (Strikes)" -> "appeals-strikes"). The existing service detail
 * route /services/[category]/[slug] uses the same scheme.
 */
export default function ServiceCategoryPage({ params }: { params: { category: string } }) {
  const { db, userById } = useStore();
  const router = useRouter();
  const resultsRef = useRef<HTMLDivElement>(null);

  const card = SERVICE_CATEGORY_CARDS.find((c) => slugify(c.category) === params.category);
  const category = card?.category ?? SERVICE_CATEGORIES.find((c) => slugify(c) === params.category);

  const services = useMemo(() => getServiceList(db), [db]);
  const inCategory = useMemo(
    () => (category ? services.filter((s) => s.category === category) : []),
    [services, category]
  );

  const [query, setQuery] = useState("");
  const [priceFrom, setPriceFrom] = useState("");
  const [priceTo, setPriceTo] = useState("");
  const [applied, setApplied] = useState({ query: "", from: "", to: "" });
  const [minDeals, setMinDeals] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState<SortKey>("popular");
  const [shown, setShown] = useState(PAGE_SIZE);

  function applySearch() {
    setApplied({ query: query.trim(), from: priceFrom, to: priceTo });
    setShown(PAGE_SIZE);
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const filtered = useMemo(() => {
    const q = applied.query.toLowerCase();
    const rows = inCategory.filter((s) => {
      if (q) {
        const sellerName = userById(s.sellerId)?.name ?? "";
        if (!`${s.title} ${s.excerpt} ${sellerName}`.toLowerCase().includes(q)) return false;
      }
      if (applied.from && s.price < Number(applied.from)) return false;
      if (applied.to && s.price > Number(applied.to)) return false;
      if (minDeals && s.deals < Number(minDeals)) return false;
      if (minRating && s.rating < Number(minRating)) return false;
      return true;
    });
    return sortServices(rows, sort);
  }, [inCategory, applied, minDeals, minRating, sort, userById]);

  function resetFilters() {
    setQuery("");
    setPriceFrom("");
    setPriceTo("");
    setApplied({ query: "", from: "", to: "" });
    setMinDeals("");
    setMinRating("");
    setShown(PAGE_SIZE);
  }

  if (!category) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Category not found</h1>
          <p className="mt-2 text-sm text-app-muted">This service category does not exist or the link is incorrect.</p>
          <Link href="/services" className="btn-primary mt-5">
            Browse all services
          </Link>
        </div>
      </div>
    );
  }

  const otherCards = SERVICE_CATEGORY_CARDS.filter((c) => c.category !== category);

  return (
    <div className="mx-auto max-w-site px-4 py-5 lg:px-6 lg:py-8">
      <Breadcrumb
        items={[{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: category }]}
      />
      <h1 className="mt-3 text-[20px] font-semibold leading-[25px] tracking-tight text-app-text lg:mt-5 lg:text-4xl lg:font-bold lg:leading-10">
        {card?.title ?? `${category} Services`}
      </h1>
      <p className="mt-1.5 max-w-3xl truncate text-[14px] leading-5 text-[#373737] dark:text-[#E8ECF3] lg:mt-2 lg:overflow-visible lg:whitespace-normal lg:text-[15px] lg:leading-6 lg:text-app-muted dark:lg:text-app-muted">
        {card?.description ??
          `Services in the ${category} category, offered by verified sellers with escrow protection on every order.`}
      </p>

      {/* Filters (pre-set to this category) */}
      <form
        className="mt-5 lg:mx-auto lg:mt-12 lg:max-w-[988px] lg:rounded-[20px] lg:border lg:border-app-border lg:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          applySearch();
        }}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-5">
          <div className="lg:flex-[1.15]">
            <label className="mb-1 block text-[14px] font-semibold leading-[18px] text-app-text lg:mb-1.5 lg:text-sm lg:font-medium lg:leading-normal" htmlFor="cat-search">
              Search
            </label>
            <input
              id="cat-search"
              className="input !h-9 !rounded-[10px] !px-3 !py-0 !text-[12px] lg:!h-auto lg:!rounded-lg lg:!py-2.5 lg:!text-sm"
              placeholder="Search by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="lg:flex-1">
            <label className="mb-1 block text-[14px] font-semibold leading-[18px] text-app-text lg:mb-1.5 lg:text-sm lg:font-medium lg:leading-normal" htmlFor="cat-price-from">
              Price
            </label>
            <div className="flex items-center gap-2">
              <input
                id="cat-price-from"
                className="input !h-9 !rounded-[10px] !px-3 !py-0 !text-[12px] lg:!h-auto lg:!rounded-lg lg:!py-2.5 lg:!text-sm"
                type="number"
                min="0"
                placeholder="from"
                value={priceFrom}
                onChange={(e) => setPriceFrom(e.target.value)}
              />
              <span aria-hidden className="shrink-0 text-app-muted">
                –
              </span>
              <input
                id="cat-price-to"
                className="input !h-9 !rounded-[10px] !px-3 !py-0 !text-[12px] lg:!h-auto lg:!rounded-lg lg:!py-2.5 lg:!text-sm"
                type="number"
                min="0"
                placeholder="to"
                aria-label="Price to"
                value={priceTo}
                onChange={(e) => setPriceTo(e.target.value)}
              />
              <span aria-hidden className="hidden shrink-0 text-sm text-app-muted lg:inline">$</span>
            </div>
          </div>
        <button type="submit" className="btn-primary !h-10 w-full shrink-0 !rounded-[12px] !py-0 lg:!h-[35px] lg:w-[162px] lg:!rounded-[10.6px] lg:!text-[12.36px]">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
          </svg>
          Search
        </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:mt-6 lg:flex lg:gap-5">
          <div className="lg:w-[198px]">
            <label className="mb-1 block text-[14px] font-semibold leading-[18px] text-app-text lg:mb-1.5 lg:text-sm lg:font-medium lg:leading-normal" htmlFor="cat-deals">
              Completed deals
            </label>
            <div className="relative">
              <ThemedSelect
              id="cat-deals"
              className="input !h-9 appearance-none !rounded-[10px] !px-3 !py-0 !pr-8 !text-[12px] lg:!h-auto lg:appearance-auto lg:!rounded-lg lg:!py-2.5 lg:!pr-3 lg:!text-sm"
              value={minDeals}
              onChange={(e) => {
                setMinDeals(e.target.value);
                setShown(PAGE_SIZE);
              }}
            >
              <option value="">Any</option>
              <option value="1">1+</option>
              <option value="10">10+</option>
              <option value="50">50+</option>
              <option value="100">100+</option>
            </ThemedSelect>
              <svg className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#135DFB] dark:text-[#6FA2FF] lg:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
              </svg>
            </div>
          </div>
          <div className="lg:w-[198px]">
            <label className="mb-1 block text-[14px] font-semibold leading-[18px] text-app-text lg:mb-1.5 lg:text-sm lg:font-medium lg:leading-normal" htmlFor="cat-rating">
              Rating
            </label>
            <div className="relative">
              <ThemedSelect
              id="cat-rating"
              className="input !h-9 appearance-none !rounded-[10px] !px-3 !py-0 !pr-8 !text-[12px] lg:!h-auto lg:appearance-auto lg:!rounded-lg lg:!py-2.5 lg:!pr-3 lg:!text-sm"
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setShown(PAGE_SIZE);
              }}
            >
              <option value="">Any</option>
              <option value="4">4.0+</option>
              <option value="4.5">4.5+</option>
              <option value="5">5.0</option>
            </ThemedSelect>
              <svg className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#135DFB] dark:text-[#6FA2FF] lg:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
              </svg>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 lg:mt-6 lg:gap-2" role="group" aria-label="Browse categories">
          {SERVICE_CATEGORIES.map((c) => {
            const active = c === category;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) router.push(`/services/${slugify(c)}`);
                }}
                className={`inline-flex h-[34px] items-center rounded-[10px] px-2.5 text-[13px] font-medium leading-none transition lg:h-auto lg:px-3.5 lg:py-2 lg:text-[13px] lg:leading-normal ${
                  active
                    ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
                    : "bg-[#fbfcfe] text-[#1F2C44] shadow-[0_1px_4px_rgba(16,24,40,0.10)] hover:bg-white dark:bg-[rgb(35,42,55)] dark:text-[#E8ECF3] dark:shadow-none dark:hover:bg-[rgb(43,51,66)] lg:bg-app-surface2 lg:shadow-none lg:hover:text-app-accentText dark:lg:bg-app-surface2"
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </form>

      {/* Results */}
      <div ref={resultsRef} className="mt-5 flex scroll-mt-24 items-center justify-end gap-3 lg:mt-8">
        <div className="relative shrink-0">
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 4v13M7 4L4 7m3-3l3 3M17 20V7m0 13l3-3m-3 3l-3-3" />
          </svg>
          <ThemedSelect
            className="input !h-9 !w-auto appearance-none !rounded-[10px] !border-0 !bg-app-surface !py-0 !pl-8 !pr-7 !text-[13px] shadow-[0_2px_10px_rgba(0,0,0,0.18)] lg:!h-[35px] lg:!text-sm"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort services"
          >
            <option value="popular">Popular</option>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="rating">Top rated</option>
          </ThemedSelect>
          <svg
            className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#135DFB] dark:text-[#6FA2FF] lg:right-2.5 lg:h-3.5 lg:w-3.5 lg:text-app-accentText"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>

      {filtered.length === 0 ? (
        inCategory.length === 0 ? (
          <div className="card mt-4 p-10 text-center">
            <p className="text-lg font-bold text-app-text">No services listed yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-app-muted">
              No seller has listed a {category} service yet. Offer this service and be the first listing buyers see.
            </p>
            <Link href="/sell" className="btn-primary mt-5">
              Sell a service
            </Link>
          </div>
        ) : (
          <div className="card mt-4 p-10 text-center">
            <p className="font-semibold text-app-text">No services match those filters</p>
            <p className="mt-1 text-sm text-app-muted">Try widening the price or rating range.</p>
            <button type="button" className="btn-secondary mt-4" onClick={resetFilters}>
              Reset filters
            </button>
          </div>
        )
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {filtered.slice(0, shown).map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
          {shown < filtered.length && (
            <div className="mt-8">
              <button
                type="button"
                className="btn-outline w-full !py-3 sm:mx-auto sm:flex sm:w-auto sm:min-w-[280px]"
                onClick={() => setShown((v) => v + PAGE_SIZE)}
              >
                Show more services
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}


      <section className="mt-10 lg:mt-14">
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {otherCards.map((c) => (
            <Link
              key={c.category}
              href={`/services/${slugify(c.category)}`}
              className="group flex flex-col rounded-2xl border border-app-border bg-app-surface p-5 shadow-[var(--shadow)] transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              <h3 className="text-base font-bold leading-snug text-app-text sm:text-lg">{c.title}</h3>
              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-app-muted">{c.description}</p>
              <span className="mt-4 flex h-10 w-10 items-center justify-center self-end rounded-xl border border-app-border bg-app-surface2 text-app-accentText transition group-hover:border-app-accent">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>
          ))}
        </div>
      </section>

    </div>
  );
}
