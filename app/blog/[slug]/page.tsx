"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useStore } from "@/lib/store";

// Client component: articles are admin-managed in the store (db.blogPosts),
// so the article is resolved by slug at runtime from published posts only.

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function slugifyHeading(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function HeroArt({ seed }: { seed: string }) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const gid = `blog${h.toString(36)}`;
  return (
    <svg viewBox="0 0 800 360" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2952FF" />
          <stop offset="100%" stopColor="#0B3AC3" />
        </linearGradient>
      </defs>
      <rect width="800" height="360" fill={`url(#${gid})`} />
      <circle cx={680} cy={60} r="130" fill="#ffffff" opacity="0.10" />
      <circle cx={90} cy={320} r="100" fill="#ffffff" opacity="0.08" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const bh = 40 + ((h >> (i * 3)) % 120);
        return <rect key={i} x={70 + i * 86} y={360 - bh} width="44" height={bh} rx="8" fill="#ffffff" opacity={0.10 + (i % 3) * 0.05} />;
      })}
      <polygon points="375,150 375,215 435,182" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

export default function BlogArticlePage({ params }: { params: { slug: string } }) {
  const { db, ready } = useStore();
  const slug = decodeURIComponent(params.slug);

  const published = useMemo(() => db.blogPosts.filter((p) => p.published), [db.blogPosts]);
  const post = published.find((p) => p.slug === slug);

  const related = useMemo(() => {
    if (!post) return [];
    return published
      .filter((p) => p.slug !== post.slug)
      .sort((a, b) => {
        const score = (x: typeof a) => x.topics.filter((t) => post.topics.includes(t)).length + (x.category === post.category ? 1 : 0);
        return score(b) - score(a) || +new Date(b.date) - +new Date(a.date);
      })
      .slice(0, 3);
  }, [published, post]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <p className="text-sm text-app-muted">Loading article…</p>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Article not found</h1>
          <p className="mt-2 text-sm text-app-muted">
            This article may have been moved or unpublished. Browse the blog for our latest guides.
          </p>
          <Link href="/blog" className="btn-primary mt-5">Browse the blog</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-app-muted">
        <Link href="/" className="link hover:underline">Home</Link>
        <span aria-hidden>/</span>
        <Link href="/blog" className="link hover:underline">Blog</Link>
        <span aria-hidden>/</span>
        <span className="font-medium text-app-text">{post.title}</span>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article>
          <span className="chip tag-niche">{post.category}</span>
          <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-app-text sm:text-4xl">{post.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-app-muted">
            <span className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">{post.author.charAt(0).toUpperCase() || "C"}</span>
              {post.author}
            </span>
            <span>{fmtDate(post.date)}</span>
            <span>{post.readMinutes} min read</span>
          </div>

          <div className="card mt-6 aspect-[16/9] overflow-hidden sm:aspect-[21/9]">
            <HeroArt seed={post.slug} />
          </div>

          {/* TL;DR */}
          <div className="mt-6 rounded-2xl border border-app-accent bg-app-secondaryBg px-5 py-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-app-accentText">TL;DR</h2>
            <p className="mt-1.5 text-[15px] leading-7 text-app-text/90">{post.tldr}</p>
          </div>

          {/* TOC (mobile / in-flow) */}
          <div className="panel mt-6 lg:hidden">
            <h2 className="font-bold text-app-text">In this article</h2>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm">
              {post.sections.map((s) => (
                <li key={s.heading}>
                  <a href={`#${slugifyHeading(s.heading)}`} className="link hover:underline">{s.heading}</a>
                </li>
              ))}
            </ol>
          </div>

          {post.sections.map((s) => (
            <section key={s.heading} id={slugifyHeading(s.heading)} className="mt-9 scroll-mt-24">
              <h2 className="text-[22px] font-bold tracking-tight text-app-text sm:text-2xl">{s.heading}</h2>
              {s.paragraphs.map((p, i) => (
                <p key={i} className="mt-3 text-[15px] leading-7 text-app-muted">{p}</p>
              ))}
            </section>
          ))}

          {/* Calculator CTA */}
          <div className="mt-10 flex flex-col items-start gap-4 rounded-2xl bg-brand-gradient p-6 text-white sm:flex-row sm:items-center">
            <div className="flex-1">
              <h2 className="text-lg font-bold">Price a channel in seconds</h2>
              <p className="mt-1 text-sm leading-6 text-white/85">
                Apply the factors from this article with our free Channel Price Calculator.
              </p>
            </div>
            <Link href="/tools/channel-price-calculator" className="shrink-0 rounded-[10px] bg-white px-6 py-3 text-sm font-bold text-[#2952FF] transition hover:brightness-95">
              Open calculator
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-1.5">
            {post.topics.map((t) => (
              <span key={t} className="chip tag-niche">#{t}</span>
            ))}
          </div>
        </article>

        {/* Sticky sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="panel hidden lg:block">
            <h2 className="font-bold text-app-text">In this article</h2>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-sm">
              {post.sections.map((s) => (
                <li key={s.heading}>
                  <a href={`#${slugifyHeading(s.heading)}`} className="link hover:underline">{s.heading}</a>
                </li>
              ))}
            </ol>
          </div>
          <div className="panel">
            <h2 className="font-bold text-app-text">Buying or selling?</h2>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">
              Every ChaneelSwap deal runs through escrow with an agent-supervised transfer and a 7-day inspection.
            </p>
            <Link href="/listings" className="btn-primary mt-4 w-full">Browse channels</Link>
            <Link href="/sell" className="btn-secondary mt-2 w-full">Sell a channel</Link>
          </div>
          <div className="panel">
            <h2 className="font-bold text-app-text">Free tools</h2>
            <ul className="mt-2.5 space-y-2 text-sm">
              <li><Link href="/tools/channel-price-calculator" className="link hover:underline">Channel Price Calculator</Link></li>
              <li><Link href="/tools/youtube-money-calculator" className="link hover:underline">YouTube Money Calculator</Link></li>
              <li><Link href="/fees" className="link hover:underline">Escrow Fee Calculator</Link></li>
              <li><Link href="/due-diligence" className="link hover:underline">Due Diligence Report</Link></li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 && (
      <section className="mt-16">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">Related Articles</h2>
        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((p) => (
            <article key={p.slug} className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md">
              <Link href={`/blog/${p.slug}`} className="block aspect-[16/9] overflow-hidden">
                <HeroArt seed={p.slug} />
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <span className="chip tag-niche self-start">{p.category}</span>
                <Link href={`/blog/${p.slug}`} className="mt-2.5 font-bold leading-snug text-app-text hover:text-app-accentText">
                  {p.title}
                </Link>
                <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-app-muted">{p.excerpt}</p>
                <div className="mt-3 text-xs text-app-muted">{fmtDate(p.date)} · {p.readMinutes} min read</div>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}
    </div>
  );
}
