"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import type { BlogPost } from "@/lib/types";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb, CoverArt, fmtDate } from "../buy/ui";

const PAGE = 8;

/** Topic pills shown under the heading (toggle a topic filter). */
const TOPIC_PILLS = [
  "AI Tools",
  "SEO",
  "Analytics",
  "How-to Guides",
  "Reviews",
  "Comparisons",
  "Monetization",
  "Content Strategy",
];

/** Category filter pills — matches the categories admins can assign. */
const FILTER_PILLS = ["All", "Reviews", "How to", "Comparison", "Analytics", "News", "Tips", "Guides", "Other"];

function matchesTopic(post: BlogPost, topic: string): boolean {
  const t = topic.toLowerCase();
  return (
    post.category.toLowerCase() === t ||
    post.topics.some((x) => x.toLowerCase() === t) ||
    (t === "how-to guides" && post.category.toLowerCase() === "how to") ||
    (t === "comparisons" && post.category.toLowerCase() === "comparison")
  );
}

function FeaturedCard({ post }: { post: BlogPost }) {
  return (
    <article className="card grid grid-cols-1 overflow-hidden md:grid-cols-2">
      <Link href={`/blog/${post.slug}`} className="relative block aspect-[16/9] md:aspect-auto md:min-h-[320px]">
        <CoverArt seed={post.slug} niche={post.category} className="absolute inset-0 h-full w-full" />
      </Link>
      <div className="flex flex-col p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold uppercase tracking-wider text-app-accentText">Featured</span>
          <span aria-hidden className="text-app-muted">·</span>
          <span className="chip bg-app-secondaryBg text-app-accentText">{post.category}</span>
          <span className="text-app-muted">{fmtDate(post.date)}</span>
        </div>
        <Link
          href={`/blog/${post.slug}`}
          className="mt-4 text-[24px] font-bold leading-snug tracking-tight text-app-text hover:text-app-accentText"
        >
          {post.title}
        </Link>
        <p className="mt-3 line-clamp-3 flex-1 text-[15px] leading-7 text-app-muted">{post.excerpt}</p>
        <p className="mt-5 text-sm text-app-muted">
          By {post.author} · {post.readMinutes} min read
        </p>
      </div>
    </article>
  );
}

function PostCard({ post }: { post: BlogPost }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
      <Link href={`/blog/${post.slug}`} className="relative block aspect-[16/9] overflow-hidden">
        <CoverArt seed={post.slug} niche={post.category} className="absolute inset-0 h-full w-full" />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="chip bg-app-secondaryBg text-app-accentText">{post.category}</span>
          <span className="text-app-muted">{fmtDate(post.date)}</span>
        </div>
        <Link
          href={`/blog/${post.slug}`}
          className="mt-3 text-[16px] font-bold leading-snug text-app-text hover:text-app-accentText"
        >
          {post.title}
        </Link>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-app-muted">{post.excerpt}</p>
        <p className="mt-4 text-xs text-app-muted">
          By {post.author} · {post.readMinutes} min read
        </p>
      </div>
    </article>
  );
}

export default function BlogPage() {
  const { db, ready } = useStore();
  const [category, setCategory] = useState("All");
  const [topic, setTopic] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const posts = useMemo(
    () =>
      db.blogPosts
        .filter((p) => p.published)
        .sort((a, b) => +new Date(b.date) - +new Date(a.date)),
    [db.blogPosts]
  );

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (topic && !matchesTopic(p, topic)) return false;
      return true;
    });
  }, [posts, category, topic]);

  const featured = filtered[0];
  const rest = filtered.slice(1);
  const totalPages = Math.max(1, Math.ceil(rest.length / PAGE));
  const pageRows = rest.slice((page - 1) * PAGE, page * PAGE);

  return (
    <div>
      {/* Header */}
      <div className="mx-auto max-w-site px-6 pb-10 pt-5 sm:pt-8">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Blog" }]} />

        <p className="mt-8 max-w-3xl text-[16px] leading-7 text-app-muted">
          Practical guides from the ChaneelSwap team on YouTube growth, analytics, monetization and buying or selling
          channels — written from the same checks we apply to every listing, and updated as the marketplace learns
          what actually works.
        </p>

        <h1 className="mt-6 max-w-2xl text-[44px] font-extrabold leading-[1.15] tracking-tight text-app-text lg:text-[39px]">
          Guides &amp; insights for YouTube creators
        </h1>

        {/* Topic pills */}
        <div className="mt-8 flex flex-wrap gap-2">
          {TOPIC_PILLS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setTopic(topic === t ? null : t); setPage(1); }}
              aria-pressed={topic === t}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                topic === t
                  ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]"
                  : "border-app-border bg-app-surface2 text-app-muted hover:border-app-accent hover:text-app-text"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Filter + articles band */}
      <section className="bg-app-surface2">
        <div className="mx-auto max-w-site px-6 py-8 sm:py-10">
          <div className="flex flex-wrap gap-2">
            {FILTER_PILLS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => { setCategory(c); setPage(1); }}
                aria-pressed={category === c}
                className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                  category === c
                    ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
                    : "border-app-border bg-app-surface text-app-muted hover:border-app-accent hover:text-app-text"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {!ready ? (
            <div className="card mt-8 p-10 text-center">
              <p className="text-sm text-app-muted">Loading articles…</p>
            </div>
          ) : posts.length === 0 ? (
            <div className="card mt-8 px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-app-secondaryBg text-app-accentText">
                <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3-.512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6-2.292m0-14.25v14.25"
                  />
                </svg>
              </div>
              <p className="mt-5 text-lg font-bold text-app-text">No articles published yet</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-app-muted">
                Our first guides on buying, selling and valuing YouTube channels are being written now. Check back
                soon — in the meantime, the marketplace is open.
              </p>
              <Link href="/listings" className="btn-outline mt-6 !rounded-full">
                Browse channels
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="card mt-8 p-10 text-center">
              <p className="font-semibold text-app-text">No articles match that filter yet</p>
              <p className="mt-1 text-sm text-app-muted">Try another category or topic.</p>
              <button
                type="button"
                className="btn-secondary mt-4"
                onClick={() => { setCategory("All"); setTopic(null); setPage(1); }}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              {featured && (
                <div className="mt-8">
                  <FeaturedCard post={featured} />
                </div>
              )}

              {pageRows.length > 0 && (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {pageRows.map((p) => (
                    <PostCard key={p.slug} post={p} />
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2"
                    disabled={page <= 1}
                    onClick={() => setPage((v) => Math.max(1, v - 1))}
                  >
                    Previous
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPage(n)}
                      className={`h-10 w-10 rounded-lg text-sm font-bold transition ${
                        page === n
                          ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
                          : "border border-app-border bg-app-surface text-app-text hover:border-app-accent"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2"
                    disabled={page >= totalPages}
                    onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-site px-6 py-14">
        <div className="max-w-3xl">
          <h2 className="text-[30px] font-bold leading-tight tracking-tight text-app-text">
            Frequently asked questions
          </h2>
          <div className="mt-6">
            <FaqAccordion
              numbered={false}
              items={[
                {
                  q: "Who writes the ChaneelSwap blog?",
                  a: "Our marketplace team — the same people who review listings and supervise transfers. Guides reflect the checks we actually apply, not generic advice.",
                },
                {
                  q: "How often are new articles published?",
                  a: "We publish when there is something genuinely useful to add: valuation updates, safety guidance and buying or selling playbooks. Quality over volume.",
                },
                {
                  q: "Can I suggest a topic?",
                  a: "Yes — raise it in any deal chat or through support. Reader questions about pricing, escrow and due diligence regularly become articles.",
                },
                {
                  q: "Are the prices in articles guaranteed?",
                  a: "No. Figures such as revenue multiples are market guidance, not promises. Every channel is priced on its own verified numbers — use the calculator and a due diligence report for a specific deal.",
                },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
