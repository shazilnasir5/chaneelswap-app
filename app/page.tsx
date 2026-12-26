"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import MarketplaceGrid from "@/components/MarketplaceGrid";
import LogoDivider from "@/components/LogoDivider";
import type { ListingView } from "@/components/ChannelCard";

function useCountUp(target: number, duration = 1200): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function Stars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} className={`h-4 w-4 ${i <= Math.round(score) ? "star" : "text-app-border"}`} fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
        </svg>
      ))}
    </span>
  );
}

const categories = [
  { href: "/buy/with-1000-subscribers", label: "1,000 Subscribers", desc: "Entry-level channels past the first monetization milestone. A fast, affordable way to start.", cta: "YouTube channels with 1,000 subscribers" },
  { href: "/buy/with-10000-subscribers", label: "10,000 Subscribers", desc: "Growing channels with a real audience and steady momentum.", cta: "YouTube channels with 10K subscribers" },
  { href: "/buy/with-100000-subscribers", label: "100K Subscribers", desc: "Established channels with strong reach and brand potential.", cta: "YouTube channels with 100K subscribers" },
  { href: "/buy/with-1000000-subscribers", label: "1M+ Subscribers", desc: "Premium creator channels with a large audience and authority.", cta: "YouTube channels with 1M+ subscribers" },
  { href: "/buy/monetized", label: "Pre-Monetized Channels", desc: "Already approved for the YouTube Partner Program, so revenue can start right away.", cta: "Buy monetized YouTube channels" },
  { href: "/buy/aged", label: "Aged Channels", desc: "Older channels with years of upload history and an audience ready to wake up.", cta: "Aged YouTube channels for sale" },
];

const homeFaqs = [
  {
    q: "How does buying a channel on ChaneelSwap work?",
    a: "Pick a channel, click Buy, and pay into escrow. The seller invites our escrow agent to the channel's Brand Account, we verify everything matches the listing, and you review the channel as a manager for 7 days. Once you confirm, ownership moves to your Google account and the seller is paid.",
  },
  {
    q: "Is my payment safe during a deal?",
    a: "Yes. Your money stays in escrow until the channel is fully transferred and you confirm primary ownership. If the seller cannot deliver or the channel does not match its listing, the deal is cancelled and you are refunded.",
  },
  {
    q: "What does ChaneelSwap charge?",
    a: "One fee per completed deal, based on the deal amount: 7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, with a $10 minimum. The buyer pays it on top of the price — listing and selling are free, and the seller receives the full listed price.",
  },
  {
    q: "How are sellers verified?",
    a: "Every seller passes an identity check (KYC) and our team reviews their channel analytics before a listing goes live. Listings with a Verified badge have also passed a full due-diligence report.",
  },
  {
    q: "Can the seller take the channel back after the sale?",
    a: "No. Transfers happen through Google's Brand Account system: the channel moves to your Google account as Primary Owner and the seller is removed entirely. No passwords are shared, so there is nothing for a seller to recover.",
  },
  {
    q: "How much should I pay for a channel?",
    a: "Monetized channels usually trade around 24–36 times monthly revenue, adjusted for niche, audience geography, growth and strike history. Our Channel Price Calculator applies the same factors so you can sanity-check any asking price.",
  },
  {
    q: "What is Instant Buy?",
    a: "Instant Buy listings are pre-verified and prepared for transfer in advance, so access is typically ready within minutes of payment. The buyer pays the escrow fee on top of the price, as on every deal.",
  },
  {
    q: "Can I see the channel link and full analytics before paying?",
    a: "Signed-in members can reveal the channel link from the listing page. Full analytics screenshots are shared privately in the deal chat, and during inspection you receive manager access to check everything live before ownership completes.",
  },
];

const compareRows: { feature: string; us: string; usKind: "green" | "yellow" | "red"; others: string; othersKind: "green" | "yellow" | "red" }[] = [
  { feature: "YouTube specialization", us: "YouTube only", usKind: "green", others: "All social media & digital assets", othersKind: "red" },
  { feature: "Escrow protection", us: "Built into every deal", usKind: "green", others: "Varies by marketplace", othersKind: "yellow" },
  { feature: "Verified sellers", us: "Identity checked (KYC)", usKind: "green", others: "Mostly self-listed", othersKind: "red" },
  { feature: "No auction format", us: "Fixed prices", usKind: "green", others: "Fixed or auctions", othersKind: "yellow" },
  { feature: "Fast transfer", us: "Instant Buy in minutes", usKind: "green", others: "Varies, up to weeks", othersKind: "yellow" },
  { feature: "Channel-specific filters", us: "Built for YouTube metrics", usKind: "green", others: "Generic filters", othersKind: "red" },
  { feature: "Real transaction data", us: "Every deal recorded", usKind: "green", others: "Not shared or partial", othersKind: "red" },
];

function StatusCircle({ kind }: { kind: "green" | "yellow" | "red" }) {
  const cls = kind === "green" ? "cmp-check" : kind === "yellow" ? "cmp-minus" : "cmp-x";
  return (
    <span className={`${cls} flex h-5 w-5 shrink-0 items-center justify-center rounded-full lg:h-[18px] lg:w-[18px]`} aria-hidden>
      {kind === "green" ? (
        <svg className="h-3.5 w-3.5 lg:h-3 lg:w-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : kind === "yellow" ? (
        <svg className="h-3.5 w-3.5 lg:h-3 lg:w-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" d="M5 12h14" />
        </svg>
      ) : (
        <svg className="h-3.5 w-3.5 lg:h-3 lg:w-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
          <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
        </svg>
      )}
    </span>
  );
}

function GreenStars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className="flex h-5 w-5 items-center justify-center rounded-[3px]"
          style={{ backgroundColor: i <= Math.round(score) ? "#00B67A" : "#D8D8D8" }}
        >
          <svg className="h-3.5 w-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
          </svg>
        </span>
      ))}
    </span>
  );
}

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

const avatarColors = ["#5B5BD6", "#C2185B", "#00897B", "#EF6C00", "#6A1B9A", "#1565C0"];

export default function HomePage() {
  const { db } = useStore();
  const liveListings = useMemo(
    () => db.listings.filter((l) => l.status === "live") as ListingView[],
    [db.listings]
  );
  const verifiedCount = liveListings.filter((l) => l.verified).length;
  const dealsCount = db.deals.filter((d) => d.status === "completed" && d.listingId).length;
  const liveAnimated = useCountUp(liveListings.length);
  const dealsAnimated = useCountUp(dealsCount);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const topSellers = useMemo(() => {
    const sellers = db.users.filter((u) => u.role === "seller" && (u.dealsClosed > 0 || u.reviewCount > 0));
    return [...sellers]
      .sort((a, b) => b.rating - a.rating || b.dealsClosed - a.dealsClosed)
      .slice(0, 4);
  }, [db.users]);

  const reviews = useMemo(
    () =>
      db.reviews
        .filter((r) => r.status === "published")
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 4),
    [db.reviews]
  );

  return (
    <div>
      {/* Hero */}
      <section className="bg-hero-gradient max-lg:bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent)_7%,var(--bg))_0%,var(--bg)_100%)]">
        <div className="mx-auto max-w-site px-5 pb-5 pt-4 sm:px-6 md:pb-10 md:pt-16 lg:pb-[28px] lg:pt-[43px]">
          {/* Mobile hero — matches the reference layout */}
          <div className="md:hidden">
            <h1 className="text-[24px] font-bold leading-[30px] tracking-tight text-app-text">
              Buy a YouTube channel or
              <br />
              account
              <br />
              Start uploading in <span className="text-app-accentText">two hours</span>
            </h1>
            <p className="mt-2 text-[15px] leading-[21px] text-app-text/85">YouTube Channels and Accounts for Sale</p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="card flex min-h-[84px] items-center gap-2.5 p-3.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: "var(--monetized-bg)" }}
                  aria-hidden
                >
                  <span className="h-3 w-3 animate-pulse rounded-full bg-[#12B605]" />
                </span>
                <span className="min-w-0">
                  <span className="block leading-tight">
                    <span className="text-[20px] font-bold text-app-text">{liveAnimated.toLocaleString()}</span>{" "}
                    <span className="text-[13px] font-bold text-[#12B605]">LIVE</span>
                  </span>
                  <span className="block text-[12px] leading-snug text-app-muted">verified listed channels</span>
                </span>
              </div>
              <div className="card flex min-h-[84px] items-center gap-2.5 p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2952FF]" aria-hidden>
                  <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <circle cx="12" cy="9" r="5" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 13.5L8 20l4-2 4 2-1.5-6.5" />
                  </svg>
                </span>
                <span className="min-w-0">
                  <span className="block text-[20px] font-bold leading-tight text-app-text">
                    {dealsAnimated.toLocaleString()}{dealsCount > 0 ? "+" : ""}
                  </span>
                  <span className="block text-[12px] leading-snug text-app-muted">deals closed by our team</span>
                </span>
              </div>
            </div>

            <div className="card mt-2.5 flex min-h-[62px] items-center gap-2.5 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2952FF]" aria-hidden>
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinejoin="round" d="M12 3l7 2.5v5.2c0 4.6-3 8-7 9.8-4-1.8-7-5.2-7-9.8V5.5L12 3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 11.8l2.2 2.2L15.5 9.5" />
                </svg>
              </span>
              <p className="text-[13px] font-bold leading-[18px] text-app-text">
                Built-in escrow protects your money until full ownership
              </p>
            </div>
          </div>

          <div className="hidden max-w-3xl md:block lg:max-w-none">
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-app-text sm:text-5xl lg:max-w-[683px] lg:text-[34.56px] lg:font-bold lg:leading-[43px]">
              Buy a YouTube channel or account
              <br />
              Start uploading in <span className="text-app-accentText">two hours</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-app-muted sm:text-lg lg:mt-3 lg:text-[16px] lg:leading-[24px] lg:text-app-text/90">
              YouTube Channels and Accounts for Sale
            </p>
          </div>

          <div className="mt-8 hidden gap-4 md:grid md:grid-cols-2 md:mt-8 md:gap-[18px]">
            <div className="card p-5 md:flex md:h-[86px] md:items-center md:gap-4 md:px-6 md:py-4">
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full md:flex" style={{ backgroundColor: "var(--monetized-bg)" }} aria-hidden>
                <span className="h-3 w-3 animate-pulse rounded-full bg-[#12B605]" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 md:hidden">
                  <span className="badge-live inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#10BC00]" /> LIVE
                  </span>
                  <span className="stat-label">Verified channels</span>
                </div>
                <div className="mt-2 text-3xl font-extrabold leading-tight text-app-text md:mt-0 md:text-[26px]">
                  {liveAnimated.toLocaleString()}{" "}
                  <span className="hidden text-[13px] font-bold text-[#12B605] md:inline">LIVE</span>
                </div>
                <p className="mt-1 text-sm text-app-muted md:hidden">
                  {liveListings.length === 0
                    ? "New verified listings will appear here as sellers join."
                    : `${verifiedCount} with a full due-diligence report, ready to buy today.`}
                </p>
                <p className="hidden text-[13.5px] leading-snug text-app-muted md:block">verified listed channels</p>
              </div>
            </div>
            <div className="card p-5 md:flex md:h-[86px] md:items-center md:gap-4 md:px-6 md:py-4">
              <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2952FF] md:flex" aria-hidden>
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <circle cx="12" cy="9" r="5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 13.5L8 20l4-2 4 2-1.5-6.5" />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="stat-label md:hidden">Channels sold by our sellers</span>
                <div className="mt-2 text-3xl font-extrabold leading-tight text-app-text md:mt-0 md:text-[26px]">{dealsAnimated.toLocaleString()}{dealsCount > 0 ? "+" : ""}</div>
                <p className="mt-1 text-sm text-app-muted md:hidden">Channels sold through ChaneelSwap escrow by verified sellers.</p>
                <p className="hidden text-[13.5px] leading-snug text-app-muted md:block">deals closed by our team</p>
              </div>
            </div>
            <div className="card p-5 md:col-span-2 md:flex md:h-[56px] md:items-center md:gap-3.5 md:px-6 md:py-0">
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2952FF] md:flex" aria-hidden>
                <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinejoin="round" d="M12 3l7 2.5v5.2c0 4.6-3 8-7 9.8-4-1.8-7-5.2-7-9.8V5.5L12 3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 11.8l2.2 2.2L15.5 9.5" />
                </svg>
              </span>
              <p className="hidden text-[15px] font-bold text-app-text md:block">
                Built-in escrow protects your money until full ownership
              </p>
              <div className="md:hidden">
                <span className="stat-label">Escrow on every deal</span>
                <div className="mt-2 text-3xl font-extrabold text-app-text">7-day</div>
                <p className="mt-1 text-sm text-app-muted">
                  Inspection window on every transfer — your money is released only after you confirm ownership.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace */}
      <section className="mx-auto max-w-site px-5 pb-6 pt-4 sm:px-6 md:py-10 lg:pb-[28.3px] lg:pt-0">
        <MarketplaceGrid listings={liveListings} batchSize={8} mobileHeading="Featured YouTube channels" />
      </section>

      {/* Top sellers strip */}
      {topSellers.length > 0 && (
        <section className="mx-auto max-w-site px-5 pb-4 sm:px-6">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-[20px] font-semibold tracking-tight text-app-text">Top sellers</h2>
            <Link href="/seller-rating" className="link text-sm font-semibold">See all sellers →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topSellers.map((s) => (
              <Link key={s.id} href={`/user/${encodeURIComponent(s.username)}`} className="card flex items-center gap-3 p-4 transition hover:shadow-md">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-lg font-bold text-white">
                  {s.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-app-text">{s.name}</span>
                  <span className="flex items-center gap-1.5 text-xs text-app-muted">
                    <Stars score={s.rating} /> {s.rating > 0 ? s.rating.toFixed(1) : "New"} · {s.dealsClosed} deals
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="mx-auto max-w-site px-5 py-7 sm:px-6 md:py-10 lg:py-[42.4px]">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-6">
          <h2 className="text-[20px] font-semibold leading-[25px] tracking-tight text-app-text max-md:order-2 md:text-3xl lg:text-[28.25px] lg:font-semibold lg:leading-[35.3px]">Browse YouTube Channels for Sale by Category</h2>
          <LogoDivider className="!py-0 max-md:order-1 md:flex-1" />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:mt-[28px] lg:grid-cols-3 lg:gap-[14.1px]">
          {categories.map((c) => (
            <div key={c.href} className="card relative overflow-hidden p-4 lg:min-h-[146px] lg:p-5">
              {/* Faint single-letter watermark, like the reference */}
              <span aria-hidden className="pointer-events-none absolute right-3 top-2 select-none text-[56px] font-extrabold leading-none text-app-text opacity-[0.05]">C</span>
              <h3 className="relative text-[15px] font-semibold text-app-text lg:text-[17px] lg:font-bold">{c.label}</h3>
              <p className="relative mt-1 text-[13px] leading-[19px] text-app-muted lg:mt-1.5 lg:text-sm lg:leading-relaxed">{c.desc}</p>
              <Link
                href={c.href}
                className="relative mt-3 flex min-h-[56px] items-center justify-between gap-3 rounded-[28px] border border-app-border px-4 py-2 text-[12px] font-semibold leading-[16px] text-app-text transition hover:border-[#2952FF] hover:text-app-accentText sm:text-sm lg:mt-4 lg:h-[35px] lg:min-h-0 lg:rounded-full lg:py-0 lg:text-[12.36px] lg:font-medium"
              >
                <span className="lg:truncate">{c.cta}</span>
                <svg className="h-4 w-4 shrink-0 text-app-accentText" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h15M14 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          ))}
        </div>
        <div className="mt-5 hidden flex-wrap gap-2 md:flex">
          {["Gaming", "Finance", "Tech", "Cooking", "Education", "Entertainment"].map((n) => (
            <Link key={n} href={`/listings?niche=${encodeURIComponent(n)}`} className="chip border border-app-border bg-app-surface text-app-text transition hover:border-[#2952FF] hover:text-app-accentText">
              {n} channels
            </Link>
          ))}
        </div>
      </section>

      {/* How to buy */}
      <section style={{ background: "var(--section-howto)" }}>
       <div className="mx-auto max-w-site px-5 py-7 sm:px-6 md:py-10">
        <div className="flex flex-col items-start gap-4 md:items-center">
          <h2 className="text-[24px] font-semibold leading-[30px] tracking-tight text-app-text md:text-center md:text-3xl lg:text-[42.38px] lg:font-semibold lg:leading-[49px]">How to Buy a YouTube Channel?</h2>
          <LogoDivider className="w-full max-w-md !py-0 max-md:max-w-none" />
        </div>

        <div className="mt-5 rounded-2xl bg-[#2952FF] p-4 text-[13.5px] leading-[20px] text-white md:p-5 md:text-base md:leading-relaxed lg:mx-auto lg:mt-7 lg:max-w-[570px] lg:text-center lg:text-[14.126px]">
          <Link href="/listings" className="font-semibold underline underline-offset-2">Buying a channel</Link> takes
          3 simple steps — every payment stays in escrow until the channel is fully yours, with our team guiding the
          transfer.
        </div>

        <div className="relative mt-7 max-w-3xl lg:mx-auto lg:max-w-[570px]">
          {/* Vertical timeline line */}
          <span aria-hidden className="absolute bottom-6 left-[7px] top-6 w-[2px] bg-[#2952FF]" />
          <div className="space-y-6">
            {[
              {
                icon: (
                  <svg className="h-[38px] w-[38px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                    <path d="M14 4.1 12 6" />
                    <path d="m5.1 8-2.9-.8" />
                    <path d="m6 12-1.9 2" />
                    <path d="M7.2 2.2 8 5.1" />
                    <path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z" />
                  </svg>
                ),
                body: (
                  <>
                    Choose a YouTube channel, <strong className="text-app-text">click &ldquo;Buy&rdquo;</strong> and
                    fill in your details.
                  </>
                ),
              },
              {
                icon: (
                  <svg className="h-[38px] w-[38px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                    <path d="m11 17 2 2a1 1 0 1 0 3-3" />
                    <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
                    <path d="m21 3 1 11h-2" />
                    <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
                    <path d="M3 4h8" />
                  </svg>
                ),
                body: (
                  <>
                    <strong className="text-app-text">Pay securely</strong> once the seller accepts. Your money stays
                    in <strong className="text-app-text">ChaneelSwap escrow</strong> until the transfer is complete.
                  </>
                ),
              },
              {
                icon: (
                  <svg className="h-[38px] w-[38px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                    <path d="M21 10.656V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.344" />
                    <path d="m9 11 3 3L22 4" />
                  </svg>
                ),
                body: (
                  <>
                    <strong className="text-app-text">Accept</strong> the Brand Account invitation and{" "}
                    <strong className="text-app-text">start using your channel</strong> right away.
                  </>
                ),
              },
            ].map((s, i) => (
              <div key={i} className="relative flex items-center gap-4">
                <span aria-hidden className="relative z-10 flex w-4 shrink-0 justify-center">
                  <span className="h-4 w-4 rounded-full bg-[#2952FF]" />
                </span>
                <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[19px] border border-app-border bg-app-secondaryBg text-app-accentText lg:rounded-2xl">
                  {s.icon}
                </span>
                <p className="text-[15px] leading-relaxed text-app-text">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
       </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-site px-5 py-7 sm:px-6 md:py-10">
        <h2 className="text-[20px] font-semibold leading-[25px] text-app-text md:text-center md:text-3xl lg:text-[42.38px] lg:leading-[31.78px]">Frequently Asked Questions</h2>
        <div className="mt-5 space-y-2.5 lg:mx-auto lg:mt-[31px] lg:max-w-[791px] lg:space-y-[10px]">
          {homeFaqs.map((f, i) => {
            const open = openFaq === i;
            return (
              <div key={f.q} className="overflow-hidden rounded-xl border-2 border-app-border bg-app-surface lg:rounded-[20px]">
                <button
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-2 text-left lg:min-h-0 lg:p-[21.189px]"
                  onClick={() => setOpenFaq(open ? null : i)}
                  aria-expanded={open}
                >
                  <span className="text-[18px] font-semibold leading-[24px] text-app-text lg:text-[17.6575px] lg:leading-[24.72px]">
                    {i + 1}. {f.q}
                  </span>
                  <span
                    className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#135DFB] text-white transition-transform duration-200 lg:h-[26px] lg:w-[26px] ${open ? "rotate-180" : ""}`}
                    aria-hidden
                  >
                    <svg className="h-5 w-5 lg:h-[18px] lg:w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </button>
                {open && <p className="px-4 pb-4 text-sm leading-relaxed text-app-muted lg:px-[21.189px] lg:pb-[21.189px]">{f.a}</p>}
              </div>
            );
          })}
        </div>
        <div className="max-md:hidden lg:text-center"><Link href="/faq" className="btn-secondary mt-5 lg:!h-[35px] lg:!rounded-[10.6px] lg:!py-0 lg:!text-[12.36px]">See all questions</Link></div>
      </section>

      {/* Reviews */}
      <section className="mx-auto max-w-site px-5 py-7 sm:px-6 md:py-10">
        <h2 className="mx-auto max-w-xl text-center text-[24px] font-bold leading-[32px] tracking-tight text-app-text md:text-3xl lg:mx-auto lg:max-w-[779px] lg:text-center lg:text-[26.49px] lg:font-bold lg:leading-[31.8px]">
          Hundreds of entrepreneurs already bought channels at ChaneelSwap
        </h2>
        <p className="mt-2 text-center text-[15px] text-app-muted lg:mt-[10px] lg:text-[14.126px]">Real reviews from completed escrow deals on ChaneelSwap.</p>
        {reviews.length === 0 ? (
          <div className="card mt-6 p-6 sm:p-8 lg:mx-auto lg:mt-8 lg:max-w-[579px] lg:text-center lg:[&>*]:mx-auto">
            <GreenStars score={0} />
            <p className="mt-3 text-lg font-bold text-app-text">No reviews yet</p>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-app-muted">Reviews from completed deals will appear here — every rating is tied to a real, escrow-protected transaction.</p>
            <Link href="/listings" className="btn-primary mt-5 lg:!h-[35px] lg:!rounded-[10.6px] lg:!py-0 lg:!text-[12.36px]">Browse channels</Link>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:mx-[14px] lg:mt-8 lg:gap-[14.1px]">
              {reviews.map((r, idx) => {
                const author = db.users.find((u) => u.id === r.authorId);
                const authorReviewCount = db.reviews.filter((x) => x.authorId === r.authorId && x.status === "published").length;
                const subline = author ? `${author.country} • ${authorReviewCount} review${authorReviewCount === 1 ? "" : "s"}` : "Verified deal";
                return (
                  <figure key={r.id} className="flex flex-col rounded-2xl bg-white p-5 text-[#1c1c1c] shadow-md">
                    <div className="flex items-start gap-3">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-white"
                        style={{ backgroundColor: avatarColors[idx % avatarColors.length] }}
                        aria-hidden
                      >
                        {r.authorName.charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-bold">{r.authorName}</span>
                        <span className="block text-[13px] text-[#6b6b6b]">{subline}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-[#6b6b6b]">{timeAgo(r.createdAt)}</span>
                    </div>
                    <div className="mt-3">
                      <GreenStars score={r.rating} />
                    </div>
                    <figcaption className="mt-2.5 text-[15px] font-bold leading-snug">{r.title}</figcaption>
                    <blockquote className="mt-1.5 flex-1 text-sm leading-relaxed text-[#2b2b2b]">{r.text}</blockquote>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-md bg-[#f0f0f0] px-2 py-1 text-xs font-medium text-[#555]">
                        {new Date(r.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                      </span>
                      <span className="rounded-md bg-[#f0f0f0] px-2 py-1 text-xs font-medium text-[#555]">{r.tags[0] ?? "Verified deal"}</span>
                    </div>
                  </figure>
                );
              })}
            </div>
            <div className="mt-6 text-center">
              <Link href="/reviews" className="btn-secondary lg:!h-[35px] lg:!rounded-[10.6px] lg:!py-0 lg:!text-[12.36px]">All reviews</Link>
            </div>
          </>
        )}
      </section>

      {/* SEO text */}
      <section style={{ background: "var(--section-seo)" }}>
       <div className="mx-auto max-w-site px-5 py-7 sm:px-6 md:py-10">
        <div className="max-w-3xl">
          <div className="flex items-center gap-6">
            <h2 className="text-[24px] font-bold leading-[32px] tracking-tight text-app-text md:text-3xl lg:text-[26.49px] lg:leading-[31.8px]">The YouTube Channel and Account Marketplace</h2>
            <LogoDivider className="hidden !py-0 md:block md:flex-1" />
          </div>

          <div className="mt-6 flex gap-3 lg:mt-7">
            <span aria-hidden className="mt-0.5 w-[3px] shrink-0 rounded bg-[#2952FF] lg:mt-1 lg:w-1" />
            <h3 className="text-[18px] font-semibold leading-[24px] tracking-tight text-app-text lg:text-xl lg:font-bold">YouTube Channels and Accounts for Sale</h3>
          </div>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-app-text/90 lg:mt-3 lg:leading-[1.75]">
            ChaneelSwap is a marketplace built for one thing: buying and selling YouTube channels. Every listing is a
            real channel with real history, from small channels that just passed their first thousand subscribers to
            established brands with millions. Before a channel goes live, our team checks the seller&apos;s identity and
            ownership. There are no auctions and no bidding wars — each channel carries a fixed price, and you can
            filter by niche, subscriber count, monetization status and monthly revenue. Start with{" "}
            <Link href="/buy/monetized" className="text-app-accentText hover:underline">monetized YouTube channels</Link>,{" "}
            <Link href="/buy/aged" className="text-app-accentText hover:underline">aged YouTube channels for sale</Link>, or{" "}
            <Link href="/buy/with-100000-subscribers" className="text-app-accentText hover:underline">channels with 100K subscribers</Link>.
          </p>

          <div className="mt-7 flex gap-3 lg:mt-8">
            <span aria-hidden className="mt-0.5 w-[3px] shrink-0 rounded bg-[#2952FF] lg:mt-1 lg:w-1" />
            <h3 className="text-[18px] font-semibold leading-[24px] tracking-tight text-app-text lg:text-xl lg:font-bold">YouTube Accounts vs Channels — What&apos;s the Difference?</h3>
          </div>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-app-text/90 lg:mt-3 lg:leading-[1.75]">
            A quick note on wording, because buyers ask about this a lot. When people search for a YouTube
            &ldquo;account&rdquo; for sale, they usually mean the same thing as a channel: an existing channel with
            subscribers, videos and watch history. On ChaneelSwap you never buy a login and password. The channel
            moves to your own Google account through a Brand Account transfer, so you keep your email, your security
            settings and full control from day one. That is the difference between buying here and buying a
            &ldquo;ready account&rdquo; with shared credentials, where the original owner can reset the password and
            take everything back. New to this? Read{" "}
            <Link href="/how-to-buy" className="text-app-accentText hover:underline">how buying a channel works</Link>{" "}
            before your first deal.
          </p>

          <div className="mt-7 flex gap-3 lg:mt-8">
            <span aria-hidden className="mt-0.5 w-[3px] shrink-0 rounded bg-[#2952FF] lg:mt-1 lg:w-1" />
            <h3 className="text-[18px] font-semibold leading-[24px] tracking-tight text-app-text lg:text-xl lg:font-bold">Why Buyers Choose ChaneelSwap</h3>
          </div>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-app-text/90 lg:mt-3 lg:leading-[1.75]">
            Channel deals go wrong when trust is left to screenshots and promises. That is why every ChaneelSwap deal
            runs through escrow: the buyer&apos;s payment is held safely, an agent supervises the Brand Account
            transfer, and the seller is paid only after the buyer confirms full ownership. Sellers pass identity
            verification before listing, buyers can order a due-diligence report on any channel, and Instant Buy
            listings are prepared in advance for transfers that complete in minutes. If something looks off during
            the 7-day inspection window, you talk to a person on our team — not a ticket queue.
          </p>

          {/* Fourth SEO subsection (mobile; desktop layout unchanged) */}
          <div className="lg:hidden">
            <div className="mt-7 flex gap-3">
              <span aria-hidden className="mt-0.5 w-[3px] shrink-0 rounded bg-[#2952FF]" />
              <h3 className="text-[18px] font-semibold leading-[24px] tracking-tight text-app-text">How the Escrow Transfer Works</h3>
            </div>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-app-text/90">
              When you buy, your payment does not go straight to the seller — it is held in escrow first. The seller
              then invites our escrow agent into the channel&apos;s Brand Account, and we check that the subscribers,
              revenue and history match the listing before you get manager access. You then have a 7-day inspection
              window to look everything over from the inside. Happy with what you see? Ownership moves to your Google
              account as Primary Owner, the seller is removed, and only then is the payment released. If the channel
              cannot be delivered as described, the deal is cancelled and your money comes back to you.
            </p>
          </div>
        </div>
       </div>
      </section>

      {/* Comparison */}
      <section className="mx-auto max-w-site px-5 pb-10 pt-2 sm:px-6 md:pb-14">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-6">
          <h2 className="text-[20px] font-semibold leading-[25px] tracking-tight text-app-text max-lg:order-2 md:text-3xl lg:text-[28.25px] lg:font-semibold lg:leading-[35.3px]">ChaneelSwap vs Others</h2>
          <LogoDivider className="!py-0 max-lg:order-1 lg:flex-1" />
        </div>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-app-muted">
          Comparing marketplaces? Here is how ChaneelSwap stacks up when the deal is a YouTube channel specifically.
        </p>
        <div className="mt-5 overflow-hidden rounded-2xl border border-app-border">
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="bg-app-surface2 lg:bg-app-surface2/60">
                <th className="w-[32%] px-2.5 py-3 text-sm font-semibold leading-5 text-app-text lg:w-[14.2%] lg:px-[14.126px] lg:py-[12.36px] lg:text-[12.36px] lg:leading-[17.66px]">Feature</th>
                <th className="w-[34%] px-2.5 py-3 text-sm font-semibold leading-5 text-app-accentText lg:w-[33.8%] lg:px-[14.126px] lg:py-[12.36px] lg:text-[12.36px] lg:leading-[17.66px]">ChaneelSwap</th>
                <th className="w-[34%] px-2.5 py-3 text-sm font-semibold leading-5 text-app-text lg:w-[52%] lg:px-[14.126px] lg:py-[12.36px] lg:text-[12.36px] lg:leading-[17.66px]">Other marketplaces</th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map((r, i) => (
                <tr key={r.feature} className={i % 2 === 1 ? "bg-app-surface2/70 lg:bg-app-surface2/50" : "bg-app-surface lg:bg-transparent"}>
                  <td className="px-2.5 py-2.5 align-top text-[13px] font-medium leading-[18.57px] text-app-text lg:px-[14.126px] lg:py-[11.9px] lg:text-[12.36px] lg:leading-[17.66px]">{r.feature}</td>
                  <td className="px-2.5 py-2.5 align-top lg:px-[14.126px] lg:py-[11.9px]">
                    <span className="flex flex-col items-start gap-1.5 lg:flex-row lg:items-center lg:gap-2">
                      <StatusCircle kind={r.usKind} />
                      <span className="text-[13px] leading-[18.57px] text-app-text lg:text-[12.36px] lg:leading-[17.66px]">{r.us}</span>
                    </span>
                  </td>
                  <td className="px-2.5 py-2.5 align-top lg:px-[14.126px] lg:py-[11.9px]">
                    <span className="flex flex-col items-start gap-1.5 lg:flex-row lg:items-center lg:gap-2">
                      <StatusCircle kind={r.othersKind} />
                      <span className="text-[13px] leading-[18.57px] text-app-text lg:text-[12.36px] lg:leading-[17.66px]">{r.others}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-app-muted">
          General marketplaces sell a bit of everything. ChaneelSwap focuses on one thing — YouTube channel deals —
          with escrow protection built into every transaction.
        </p>
      </section>
    </div>
  );
}
