"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Breadcrumb, Stars, fmtDate, publishedReviews, sellerHref } from "../buy/ui";
import { serviceHref } from "../services/data";

const PAGE = 6;

export default function ReviewsPage() {
  const { db, serviceById } = useStore();
  const [shown, setShown] = useState(PAGE);
  const [tag, setTag] = useState<string>("All");

  const all = useMemo(
    () => [...publishedReviews(db)].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [db]
  );
  const stats = useMemo(() => {
    const count = all.length;
    const avg = count ? all.reduce((a, r) => a + r.rating, 0) / count : 0;
    const verifiedPct = count ? Math.round((all.filter((r) => r.dealId).length / count) * 100) : 0;
    const fiveStar = count ? Math.round((all.filter((r) => r.rating >= 5).length / count) * 100) : 0;
    return { count, avg, verifiedPct, fiveStar };
  }, [all]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    all.forEach((r) => r.tags.forEach((t) => set.add(t)));
    return ["All", ...Array.from(set).slice(0, 8)];
  }, [all]);

  const filtered = tag === "All" ? all : all.filter((r) => r.tags.includes(tag));

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Reviews" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">Reviews</h1>
      <p className="mx-auto mt-3 max-w-3xl text-center text-[15px] leading-7 text-app-muted">
        Reviews come from completed escrow deals — buyers and sellers rate each other after the transfer finishes, so
        every rating here is tied to a real transaction.
      </p>
      {/* Hero stats */}
      <div className="panel mt-7 grid grid-cols-2 gap-5 text-center sm:flex sm:flex-wrap sm:items-center sm:gap-8 sm:text-left">
        <div>
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <span className="text-4xl font-extrabold text-app-text">{stats.count ? stats.avg.toFixed(1) : "—"}</span>
            <Stars value={stats.avg} />
          </div>
          <div className="stat-label mt-1">Average rating</div>
        </div>
        <div>
          <div className="text-4xl font-extrabold text-app-text">{stats.count}</div>
          <div className="stat-label mt-1">Published reviews</div>
        </div>
        <div>
          <div className="text-4xl font-extrabold text-app-text">{stats.verifiedPct}%</div>
          <div className="stat-label mt-1">From verified deals</div>
        </div>
        <div>
          <div className="text-4xl font-extrabold text-app-text">{stats.fiveStar}%</div>
          <div className="stat-label mt-1">Five-star reviews</div>
        </div>
      </div>

      {all.length === 0 ? (
        <div className="card mt-7 p-10 text-center">
          <p className="text-lg font-bold text-app-text">No reviews yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-app-muted">
            Reviews appear after completed deals — buyers and sellers rate each other once the escrow transfer finishes.
          </p>
          <Link href="/listings" className="btn-primary mt-5">Browse channels</Link>
        </div>
      ) : (
        <>
      {/* Tag filter */}
      <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {tags.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => { setTag(t); setShown(PAGE); }}
            className={`chip shrink-0 border transition ${tag === t ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]" : "border-app-border bg-app-surface text-app-text hover:border-app-accent"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Review cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.slice(0, shown).map((r) => {
          const seller = r.targetType === "seller" ? db.users.find((u) => u.id === r.targetId) : undefined;
          const service = r.targetType === "service" ? serviceById(r.targetId) : undefined;
          return (
            <article key={r.id} className="card flex flex-col p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-gradient font-bold text-white">
                  {r.authorName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold text-app-text">{r.authorName}</div>
                  <div className="text-xs text-app-muted">{fmtDate(r.createdAt)}</div>
                </div>
                <span className="ml-auto"><Stars value={r.rating} /></span>
              </div>
              {r.title && <h3 className="mt-3 font-semibold text-app-text">{r.title}</h3>}
              <p className="mt-1.5 flex-1 text-sm leading-6 text-app-text/90">{r.text}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="badge chip-green">Verified deal</span>
                {r.tags.map((t) => (
                  <span key={t} className="chip tag-niche">{t}</span>
                ))}
              </div>
              {seller && (
                <p className="mt-3 text-xs text-app-muted">
                  Review for seller{" "}
                  <Link href={sellerHref(seller)} className="link font-semibold">{seller.name}</Link>
                </p>
              )}
              {service && (
                <p className="mt-3 text-xs text-app-muted">
                  Review for service{" "}
                  <Link href={serviceHref(service)} className="link font-semibold">{service.title}</Link>
                </p>
              )}
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card mt-6 p-10 text-center">
          <p className="font-semibold text-app-text">No reviews with this tag yet</p>
        </div>
      )}

      {shown < filtered.length && (
        <div className="mt-8 text-center">
          <button type="button" className="btn-outline !rounded-xl !px-8 !py-3" onClick={() => setShown((v) => v + PAGE)}>
            Load more ({filtered.length - shown} remaining)
          </button>
        </div>
      )}
        </>
      )}

      <section className="panel mt-14 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-app-text">Every review starts with a protected deal</h2>
          <p className="mt-1 text-sm leading-6 text-app-muted">
            Browse verified listings and buy through escrow — then your experience becomes part of this page.
          </p>
        </div>
        <Link href="/listings" className="btn-primary shrink-0">Browse channels</Link>
      </section>
    </div>
  );
}
