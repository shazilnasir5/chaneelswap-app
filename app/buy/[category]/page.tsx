"use client";

import { useMemo } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useStore } from "@/lib/store";
import MarketplaceGrid from "@/components/MarketplaceGrid";
import FaqAccordion from "@/components/FaqAccordion";
import LogoDivider from "@/components/LogoDivider";
import { Breadcrumb, BUY_CATEGORIES, fmtNum, type ListingX } from "../ui";

const SEO_COPY: Record<string, { heading: string; paragraphs: string[] }[]> = {
  "with-1000-subscribers": [
    {
      heading: "Why start with a 1,000-subscriber channel?",
      paragraphs: [
        "Crossing 1,000 subscribers is the first real proof that a channel can attract an audience. Buying at this level skips the slowest growth phase — the months of uploading to near-zero views — while keeping the purchase price modest enough to learn on.",
        "Channels in this range suit creators testing a niche, businesses that want an existing subscriber base for product content, and buyers who plan to grow with Shorts and consistent uploads. Look for steady recent views rather than one viral video from long ago.",
      ],
    },
    {
      heading: "What to check before you buy",
      paragraphs: [
        "Check the last 28 days of views, the upload rhythm, and whether the audience language matches the content you plan to publish. A small channel with loyal viewers in one clear niche is usually worth more than a slightly bigger channel with scattered topics.",
        "Every purchase on ChaneelSwap goes through escrow: you inspect the channel with manager access before primary ownership moves, so the numbers you see in analytics are the numbers you are actually buying.",
      ],
    },
  ],
  "with-10000-subscribers": [
    {
      heading: "The 10K sweet spot",
      paragraphs: [
        "Channels above 10,000 subscribers have usually found a repeatable content format. That makes their view counts more predictable and their audiences easier to keep after a change of ownership — as long as you respect the niche they subscribed for.",
        "Prices here vary widely with monetization and revenue. A monetized 10K channel with steady monthly income is valued mostly on that income; a non-monetized one is valued on audience quality and growth trend.",
      ],
    },
    {
      heading: "Valuing a 10K channel fairly",
      paragraphs: [
        "Compare price against monthly revenue, views per video, and audience geography. High-RPM audiences (for example US or Gulf viewers in finance and tech) support higher prices than the same view count in low-RPM regions.",
        "Use our Channel Price Calculator for a quick sanity check, and consider a due diligence report on larger purchases — it is free for monetized listings at $500 and above.",
      ],
    },
  ],
  "with-100000-subscribers": [
    {
      heading: "Buying a six-figure channel",
      paragraphs: [
        "At 100,000 subscribers and beyond, a channel is a media asset: it can carry sponsorships, affiliate income and product launches alongside ad revenue. The back catalogue alone often generates meaningful watch time every month.",
        "Because the sums are larger, verification matters more. On ChaneelSwap the transfer is agent-supervised, payment sits in escrow during a 7-day inspection, and sellers complete identity verification before they can list.",
      ],
    },
    {
      heading: "Protecting a big purchase",
      paragraphs: [
        "Review revenue consistency over 12 months, not just the last 28 days. Check for copyright strikes, reused-content warnings and audience geography that matches the claimed RPM.",
        "A due diligence report covers exactly these checks and is free for monetized listings priced $500 or more, so there is little reason to skip it at this level.",
      ],
    },
  ],
  "with-1000000-subscribers": [
    {
      heading: "Million-subscriber channels",
      paragraphs: [
        "Channels with a million or more subscribers rarely change hands publicly. When they do, the price reflects brand value and sponsorship rates as much as ad revenue, and both sides expect a careful, supervised transfer.",
        "ChaneelSwap handles these deals with full escrow, identity-verified parties and an agent present through every step of the Brand Account handover.",
      ],
    },
    {
      heading: "Due diligence at this level",
      paragraphs: [
        "Before committing, verify ownership history, AdSense standing, strike history and the true geography of watch time. Our due diligence report summarises these checks in a single document with a clear risk rating.",
        "If you are looking for a specific niche at this size, start a deal chat on the closest listing or contact support — high-value inventory often sells before it is widely promoted.",
      ],
    },
  ],
  monetized: [
    {
      heading: "What “pre-monetized” really means",
      paragraphs: [
        "A pre-monetized channel is already accepted into the YouTube Partner Program, so it can earn ad revenue immediately. You skip the 1,000-subscriber and 4,000-watch-hour thresholds — or the Shorts equivalent — and the review wait that follows.",
        "Monetization status transfers with the channel, but your own AdSense account must be linked during the handover, and YouTube can re-review a channel after ownership changes. Clean, original content history keeps that risk low.",
      ],
    },
    {
      heading: "Pricing a monetized channel",
      paragraphs: [
        "Monetized channels are priced mainly on monthly revenue: most sales land between roughly 24 and 36 times monthly income, adjusted for niche, audience geography, growth trend and strike history.",
        "Check that revenue is stable across several months and that views are not propped up by a single video. Our price calculator applies the same factors so you can compare a listing's asking price against a fair range.",
      ],
    },
  ],
  aged: [
    {
      heading: "Why buyers look for aged channels",
      paragraphs: [
        "An older channel carries history: years of uploads, accumulated watch time and an audience that has stuck around. That track record can make growth easier than starting from a brand-new account, especially in competitive niches.",
        "Age by itself guarantees nothing, though. An aged channel with no recent uploads may need reviving, while one with steady recent views is ready to build on immediately.",
      ],
    },
    {
      heading: "Checking an aged channel properly",
      paragraphs: [
        "Look at the last 90 days of uploads and views, not just the creation year. Confirm there are no active strikes and that the content still matches the audience you want to reach.",
        "Escrow inspection gives you manager access to verify all of this in the real analytics before ownership — and your money — change hands.",
      ],
    },
  ],
};

/** Mobile H1 wording ("Buy …" style, like the reference category hero). */
const MOBILE_TITLES: Record<string, string> = {
  "with-1000-subscribers": "Buy YouTube Channels with 1,000 Subscribers",
  "with-10000-subscribers": "Buy YouTube Channels with 10,000 Subscribers",
  "with-100000-subscribers": "Buy YouTube Channels with 100,000 Subscribers",
  "with-1000000-subscribers": "Buy YouTube Channels with 1,000,000 Subscribers",
  monetized: "Buy Pre-Monetized YouTube Channels",
  aged: "Buy Aged YouTube Channels",
};

const SEO_TITLES: Record<string, string> = {
  "with-1000-subscribers": "YouTube Channels with 1,000 Subscribers: Past the First Milestone",
  "with-10000-subscribers": "YouTube Channels with 10,000 Subscribers: A Proven Audience",
  "with-100000-subscribers": "YouTube Channels with 100,000 Subscribers: A Media Asset",
  "with-1000000-subscribers": "YouTube Channels with 1,000,000 Subscribers: Rare and In Demand",
  monetized: "Pre-Monetized YouTube Channels: Revenue From Day One",
  aged: "Aged YouTube Channels: History You Can Build On",
};

const HOW_TITLES: Record<string, string> = {
  "with-1000-subscribers": "How to Buy a YouTube Channel with 1K Subscribers",
  "with-10000-subscribers": "How to Buy a YouTube Channel with 10K Subscribers",
  "with-100000-subscribers": "How to Buy a YouTube Channel with 100K Subscribers",
  "with-1000000-subscribers": "How to Buy a YouTube Channel with 1M Subscribers",
  monetized: "How to Buy a Pre-Monetized YouTube Channel",
  aged: "How to Buy an Aged YouTube Channel",
};

export default function BuyCategoryPage({ params }: { params: { category: string } }) {
  const { db } = useStore();

  const category = BUY_CATEGORIES.find((c) => c.slug === params.category);
  if (!category) notFound();

  const live = (db.listings as ListingX[]).filter((l) => l.status === "live");
  const matched = live.filter(category.match);
  const base = matched;

  const stats = useMemo(() => {
    const count = base.length;
    const totalSubs = base.reduce((a, l) => a + l.subscribers, 0);
    const avgPrice = count ? Math.round(base.reduce((a, l) => a + l.price, 0) / count) : 0;
    const monetizedPct = count ? Math.round((base.filter((l) => l.monetized).length / count) * 100) : 0;
    return { count, totalSubs, avgPrice, monetizedPct };
  }, [base]);

  const dealsCount = db.deals.filter((d) => d.status === "completed" && d.listingId).length;
  const related = BUY_CATEGORIES.filter((c) => c.slug !== category.slug).slice(0, 3);
  const seo = SEO_COPY[category.slug] ?? [];

  return (
    <div className="pb-8">
      {/* Page-scoped mobile overrides for shared grid/filter/FAQ internals
          (preset pill, filter sizing, featured label, FAQ question size).
          Desktop lg+ is restored/untouched by the min-width block. */}
      <style>{`
        @media (max-width: 1023.5px) {
          .buy-cat-faq button .faq-q { font-size: 18px; font-weight: 600; line-height: 25px; }
        }
      `}</style>

      {/* Hero (navy gradient on mobile, like the homepage/reference) */}
      <section className="max-lg:bg-hero-gradient">
        <div className="mx-auto max-w-site px-5 pb-4 pt-2.5 lg:px-6 lg:pb-0 lg:pt-[23px]">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Buy YouTube Channels", href: "/listings" },
              { label: category.short },
            ]}
          />

          <div className="lg:grid lg:grid-cols-[minmax(0,683px)_1fr] lg:items-start lg:gap-x-10">
          <div className="mt-3.5 lg:mt-[45px]">
            <h1 className="text-[24px] font-bold leading-[30px] tracking-tight text-app-text lg:max-w-[683px] lg:text-[34.56px] lg:leading-[43px]">
              {MOBILE_TITLES[category.slug] ?? `Buy ${category.title}`}
            </h1>
            <p className="mt-2 max-w-3xl text-[14px] leading-5 text-[#3D4451] dark:text-[#DFE3EA] lg:mt-3 lg:text-[15px] lg:leading-7 lg:text-app-muted dark:lg:text-app-muted">
              {category.blurb}
            </p>
          </div>

          {/* Live stats */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:mt-[45px] lg:gap-[18px]">
            <div className="card flex min-h-[84px] items-center gap-3 p-3.5 lg:h-[86px] lg:p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: "var(--monetized-bg)" }} aria-hidden>
                <span className="h-3 w-3 animate-pulse rounded-full bg-[#12B605]" />
              </span>
              <div>
                <div className="text-[20px] font-extrabold leading-none text-app-text lg:text-2xl">{fmtNum(stats.count)} <span className="text-[12px] font-bold text-green-500 lg:text-sm">LIVE</span></div>
                <div className="mt-1 text-[11px] leading-tight text-app-muted lg:text-xs">verified listed channels</div>
              </div>
            </div>
            <div className="card flex min-h-[84px] items-center gap-3 p-3.5 lg:h-[86px] lg:p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2952FF]" aria-hidden>
                <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <circle cx="12" cy="9" r="5" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 13.5L8 20l4-2 4 2-1.5-6.5" />
                </svg>
              </span>
              <div>
                <div className="text-[20px] font-extrabold leading-none text-app-text lg:text-[26px]">{fmtNum(dealsCount)}{dealsCount > 0 ? "+" : ""}</div>
                <div className="mt-1 text-[11px] leading-tight text-app-muted lg:text-[13px]">deals closed by our team</div>
              </div>
            </div>
            <div className="card col-span-2 flex min-h-[62px] items-center gap-3 p-3.5 lg:h-[56px] lg:min-h-0 lg:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-white lg:h-9 lg:w-9 lg:bg-app-secondaryBg lg:text-app-accentText">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
              </span>
              <p className="text-[13px] font-bold leading-snug text-app-text lg:text-sm lg:font-semibold">Built-in escrow protects your money until full ownership</p>
            </div>
          </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-site px-5 lg:px-6">
      {/* Preset filter + shared marketplace grid */}
      <div className="buy-cat-grid mt-3 lg:mt-[28px]">
        <MarketplaceGrid
          key={category.slug}
          listings={live}
          mobileHeading="Featured YouTube channels"
          initialFilters={category.preset}
          batchSize={8}
          scopeEmpty={matched.length === 0}
          emptyTitle="No channels in this category yet"
          emptyBody="New verified listings are added as sellers join. Browse all channels, or be the first to list one in this category."
        />
      </div>

      <section className="mt-8 lg:mt-10">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:gap-6">
          <h2 className="text-[20px] font-semibold leading-[25px] tracking-tight text-app-text max-md:order-2 lg:text-[28.25px] lg:font-semibold lg:leading-[35.3px]">Browse YouTube Channels for Sale by Category</h2>
          <LogoDivider className="!py-0 max-md:order-1 md:flex-1" />
        </div>
        <div className="mt-4 space-y-3 md:mt-5 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 lg:grid-cols-3">
          {BUY_CATEGORIES.map((c) => (
            <div key={c.slug} className={`card relative p-5 max-lg:overflow-hidden ${c.slug === category.slug ? "lg:!border-[var(--selected-border)] lg:!bg-[var(--selected-bg)] dark:lg:!bg-app-surface" : ""}`}>
              <span aria-hidden className="pointer-events-none absolute right-3 top-2 select-none text-[56px] font-extrabold leading-none text-app-text opacity-[0.05]">C</span>
              <h3 className="relative text-[16px] font-semibold leading-[22px] text-app-text lg:text-lg lg:font-bold lg:leading-normal">{c.short}</h3>
              <p className="relative mt-1.5 line-clamp-2 text-[13px] leading-[19px] text-app-muted lg:text-sm lg:leading-6">{c.blurb}</p>
              <Link href={`/buy/${c.slug}`} className="relative mt-3 flex items-center justify-between gap-3 rounded-xl border border-app-border px-4 py-2.5 text-[13px] font-semibold text-app-text transition hover:border-app-accent lg:mt-4 lg:py-3 lg:text-sm">
                <span>{c.cta}</span>
                <span aria-hidden className="text-app-accentText">→</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* SEO article */}
      <article className="mt-10 lg:mt-14 lg:max-w-[840px]">
        <h2 className="mb-5 text-[24px] font-bold leading-[32px] tracking-tight text-app-text lg:text-[26.49px] lg:leading-[31.8px]">
          {SEO_TITLES[category.slug] ?? category.title}
        </h2>
        {seo.map((sec, i) => (
          <section key={i} className={i > 0 ? "mt-6 lg:mt-8" : ""}>
            <div className="flex items-center gap-6">
              <h3 className="flex items-start gap-2.5 text-[20px] font-semibold leading-[26px] tracking-tight text-app-text lg:text-[22px] lg:font-bold lg:leading-normal"><span aria-hidden className="mt-1 h-5 w-1 shrink-0 rounded bg-[#2952FF] lg:mt-1.5" />{sec.heading}</h3>
              {i < 2 && <LogoDivider className="hidden !py-0 md:block md:flex-1" />}
            </div>
            {sec.paragraphs.map((p, j) => (
              <p key={j} className="mt-2.5 pl-[14px] text-[14px] leading-[22px] text-[#3D4451] dark:text-[#E8ECF3] lg:mt-3 lg:pl-0 lg:text-[15px] lg:leading-7 lg:text-app-muted dark:lg:text-app-muted">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>

      <section className="mt-10 lg:mt-14">
        <h2 className="text-[24px] font-semibold leading-[30px] tracking-tight text-app-text lg:text-center lg:text-[42.38px] lg:leading-[49px]">{HOW_TITLES[category.slug] ?? "How to Buy a YouTube Channel"}</h2>
        <div className="mx-auto max-w-3xl">
        <LogoDivider className="w-full max-w-md !py-3 max-md:max-w-none lg:mx-auto" />
        <div className="rounded-[15px] bg-[#2952FF] px-4 py-3 text-[14px] font-normal leading-5 text-white lg:rounded-2xl lg:px-5 lg:py-4 lg:text-[15px] lg:font-semibold lg:leading-6">
          Buy a YouTube channel in 3 simple steps — with escrow protection and full support
        </div>
        {/* Mobile timeline (reference style: dots + line, 60px icon tiles) */}
        <div className="relative mt-5 lg:hidden">
          <span aria-hidden className="absolute bottom-6 left-[7px] top-6 w-[2px] bg-[#2952FF]" />
          <div className="space-y-4">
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
                    <strong className="font-bold">Choose a YouTube channel,</strong> click &ldquo;Buy&rdquo; and fill out
                    your details — check metrics, analytics and the seller rating first.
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
                    <strong className="font-bold">Pay securely</strong> after the seller accepts. Funds stay in{" "}
                    <strong className="font-bold">ChaneelSwap escrow</strong> — zero risk — while our agent supervises
                    the transfer.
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
                    <strong className="font-bold">Accept the channel invitation</strong> via Google Brand Account and{" "}
                    <strong className="font-bold">start using it immediately.</strong> After the 7-day inspection,
                    ownership moves to you and the seller is paid.
                  </>
                ),
              },
            ].map((st, i) => (
              <div key={i} className="relative flex items-center gap-3">
                <span aria-hidden className="relative z-10 flex w-4 shrink-0 justify-center">
                  <span className="h-4 w-4 rounded-full bg-[#2952FF]" />
                </span>
                <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[19px] border border-app-border bg-app-secondaryBg text-app-accentText">
                  {st.icon}
                </span>
                <p className="text-[14px] leading-[21px] text-app-text">{st.body}</p>
              </div>
            ))}
          </div>
        </div>

        <ol className="relative mt-6 hidden space-y-5 lg:block">
          <span aria-hidden className="absolute bottom-8 left-[21px] top-3 w-px bg-app-border" />
          {[
            { t: "Choose a YouTube channel, click “Buy” and fill out your details.", d: "Check metrics, analytics screenshots and the seller rating before you start the deal." },
            { t: "Pay securely after the seller accepts. Funds are held in ChaneelSwap escrow — zero risk.", d: "Our agent supervises the transfer and you inspect the channel with manager access." },
            { t: "Accept the channel invitation via Google Brand Account and start using it immediately.", d: "After the 7-day inspection, primary ownership moves to you and the seller is paid." },
          ].map((st, i) => (
            <li key={i} className="relative flex gap-4">
              <span className="z-10 mt-4 h-3 w-3 shrink-0 translate-x-[15px] rounded-full bg-[#2952FF]" aria-hidden />
              <div className="card flex-1 p-5">
                <p className="text-[15px] font-semibold leading-6 text-app-text">{st.t}</p>
                <p className="mt-1.5 text-sm leading-6 text-app-muted">{st.d}</p>
              </div>
            </li>
          ))}
        </ol>
        </div>
      </section>

      <div className="buy-cat-faq mx-auto mt-10 max-w-3xl lg:mt-14 lg:max-w-[791px]">
        <h2 className="text-[20px] font-semibold leading-[25px] tracking-tight text-app-text lg:text-center lg:text-[42.38px] lg:font-semibold lg:leading-[49px]">Frequently Asked Questions</h2>
        <div className="mt-4 lg:mt-5">
          <FaqAccordion items={[
              {
                q: `Are ${category.short.toLowerCase()} listings verified before they go live?`,
                a: "Yes. Sellers complete identity verification and each listing is reviewed before it appears. You can also order a due diligence report for a deeper check — it is free for monetized listings priced $500 or more.",
              },
              {
                q: "How does payment work?",
                a: "You pay into escrow, not directly to the seller. The money is released only after the agent-supervised transfer completes and you confirm full ownership.",
              },
              {
                q: "Can I inspect the channel before owning it?",
                a: "Yes. During the 7-day inspection window you receive manager access to review analytics, videos and settings before primary ownership moves to you.",
              },
              {
                q: "What fees will I pay?",
                a: "The escrow fee depends on the deal amount (7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, $10 minimum) and is paid by the buyer on top of the price — sellers pay nothing. See the fees page for the full breakdown.",
              },
              {
                q: "What if the channel does not match the listing?",
                a: "Raise it in the deal chat during inspection. Our agent reviews the evidence and can pause or reverse the deal, with refunds returned to your balance when a claim is upheld.",
              },
            ]}
          />
        </div>
      </div>

      {/* Related categories */}
      <section className="mt-10 lg:mt-14">
        <div className="flex items-center gap-6">
          <h2 className="text-[20px] font-bold leading-[25px] tracking-tight text-app-text lg:text-[17.66px] lg:leading-[25px]">Browse Related Categories</h2>
          <LogoDivider className="hidden !py-0 md:block md:flex-1" />
        </div>
        <div className="mt-4 flex flex-row flex-wrap items-start gap-2 lg:gap-2.5">
          {related.map((c) => (
            <Link
              key={c.slug}
              href={`/buy/${c.slug}`}
              className="btn-outline !h-[42px] max-w-full whitespace-nowrap !rounded-full !border-[#9AA3B2] !px-4 !py-0 !text-[#232A37] dark:!border-[#4A5468] dark:!text-white lg:whitespace-normal lg:!h-[35px] lg:!border-app-accent lg:!px-5 lg:!py-0 lg:!text-[12.36px] lg:font-medium lg:!text-app-accentText dark:lg:!text-app-accentText"
            >
              <span className="truncate">{c.cta}</span> <span aria-hidden>↗</span>
            </Link>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
