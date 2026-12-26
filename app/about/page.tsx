"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { siteConfig } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb, fmtNum, publishedReviews } from "../buy/ui";

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

const PATHS = {
  badgeCheck:
    "M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  lock: "M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z",
  shield:
    "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  handshake:
    "M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185-.083 3.043-.677a2.25 2.25 0 013.043 0c.859.594 1.956.838 3.043.677 1.584-.233 2.707-1.626 2.707-3.227V8.25M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375C2.754 3.75 2.25 4.254 2.25 4.875v1.5c0 .621.504 1.125 1.125 1.125z",
  users:
    "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  play: "M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 010 1.972l-11.54 6.347a1.125 1.125 0 01-1.667-.986V5.653z",
  chart:
    "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
  key: "M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H4.5v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z",
  clock: "M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z",
  scale:
    "M12 3v17.25m0 0c-1.472 0-2.882.265-4.185.75M12 20.25c1.472 0 2.882.265 4.185.75M18.75 4.97A48.416 48.416 0 0012 4.5c-2.291 0-4.512.16-6.66.47m13.41 0c1.01.143 1.89.317 2.557.52 1.278.4 1.093 1.1-.657 1.516a13.652 13.652 0 01-2.196.635M5.25 4.97c-1.01.143-1.89.317-2.557.52-1.278.4-1.093 1.1.657 1.516.654.15 1.39.365 2.196.635m0 0a48.594 48.594 0 0113.41 0m-13.41 0c-.21.814-.406 1.652-.587 2.51-.37 1.748.278 2.523 1.837 2.523 1.559 0 2.207-.775 1.837-2.523-.181-.858-.377-1.696-.587-2.51m13.41 0c.21.814.406 1.652.587 2.51.37 1.748-.278 2.523-1.837 2.523s-2.207-.775-1.837-2.523c.181-.858.377-1.696.587-2.51",
};

export default function AboutPage() {
  const { db } = useStore();
  const liveListings = db.listings.filter((l) => l.status === "live").length;
  const sellers = db.users.filter((u) => u.role === "seller").length;
  const completedDeals = db.deals.filter((d) => d.status === "completed").length;
  const reviews = publishedReviews(db).length;

  return (
    <div>
      {/* Full-bleed gradient hero */}
      <section className="bg-hero-gradient">
        <div className="mx-auto max-w-site px-6 pb-12 pt-5 sm:pb-16 sm:pt-8">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "About" }]} />

          <span className="mt-10 inline-flex items-center gap-2 rounded-full bg-app-secondaryBg px-4 py-2 text-sm font-semibold text-app-accentText sm:mt-12">
            <Icon d={PATHS.badgeCheck} className="h-4 w-4 shrink-0" />
            Escrow-protected YouTube channel deals
          </span>

          <h1 className="mt-6 max-w-2xl text-[36px] font-extrabold leading-[1.12] tracking-tight text-app-text lg:text-[53px]">
            A safer way to buy and sell YouTube channels
          </h1>
          <p className="mt-5 max-w-2xl text-[16px] leading-7 text-app-muted">
            {siteConfig.name} is a marketplace made only for YouTube — channels, services and tools in one place.
            Your payment sits in escrow while an agent runs the ownership transfer, so neither side has to trust a
            stranger with money or a channel.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/listings" className="btn-primary !rounded-xl !px-6 !py-3.5 !text-[15px]">
              Browse channels
              <span aria-hidden>→</span>
            </Link>
            <Link
              href="/services"
              className="btn-outline !rounded-xl !border-app-border !bg-app-surface !px-6 !py-3.5 !text-[15px] !text-app-text"
            >
              Browse services
            </Link>
            <Link
              href="/sell"
              className="btn-outline !rounded-xl !border-app-border !bg-app-surface !px-6 !py-3.5 !text-[15px] !text-app-text"
            >
              Start selling
            </Link>
          </div>

          <div className="mt-9 flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium text-app-muted">
            {[
              { icon: PATHS.lock, label: "SSL encrypted" },
              { icon: PATHS.handshake, label: "Escrow protected" },
              { icon: PATHS.shield, label: "Ownership verified" },
            ].map((t) => (
              <span key={t.label} className="inline-flex items-center gap-2">
                <span className="text-app-accentText">
                  <Icon d={t.icon} className="h-[18px] w-[18px]" />
                </span>
                {t.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-site px-6 pb-4">
        {/* Stats — divided strip, honest live counts */}
        <section className="mt-10">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-app-border bg-app-border lg:grid-cols-4">
            {[
              { value: fmtNum(liveListings), label: "Live verified listings on the marketplace right now" },
              { value: fmtNum(sellers), label: "Registered sellers who have listed with us" },
              { value: fmtNum(completedDeals), label: "Escrow deals completed through the platform" },
              { value: fmtNum(reviews), label: "Reviews left after verified deals" },
            ].map((s) => (
              <div key={s.label} className="bg-app-surface p-6">
                <div className="text-[30px] font-extrabold leading-tight text-app-accentText">{s.value}</div>
                <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-app-muted">
            Live marketplace numbers, taken from current listings, sellers and deals — not rounded-up claims.
          </p>
        </section>

        {/* Why we built it */}
        <section className="mt-16">
          <h2 className="text-[30px] font-bold leading-tight tracking-tight text-app-text">
            Why we built {siteConfig.name}
          </h2>
          <div className="mt-4 max-w-3xl space-y-4 text-[15px] leading-7 text-app-muted">
            <p>
              Channel sales used to run on chat messages and screenshots. Buyers wired money and hoped the login
              details were real; sellers handed over ownership and hoped the payment would follow. When it went
              wrong, there was nobody in the middle to put it right.
            </p>
            <p>
              We built {siteConfig.name} to put a proper process around that exchange: escrow holds the funds, an
              agent supervises the Brand Account handover, and every step is recorded in the deal chat. Creators get
              a fair price for what they built, and buyers can check exactly what they are paying for before money
              moves.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: PATHS.shield,
                t: "Escrow on every deal",
                d: "Payments are held by the marketplace until ownership is confirmed — no direct payments, no exceptions.",
              },
              {
                icon: PATHS.users,
                t: "Agent-run transfers",
                d: "A real person joins the handover and checks the channel matches its listing before you inspect it.",
              },
              {
                icon: PATHS.clock,
                t: `${siteConfig.transferWaitDays}-day inspection`,
                d: "Manager access lets buyers verify analytics and content inside the channel before completion.",
              },
              {
                icon: PATHS.badgeCheck,
                t: "Verified sellers",
                d: "Identity checks are required to list, and due diligence reports add a Verified badge.",
              },
            ].map((c) => (
              <div key={c.t} className="card p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-app-secondaryBg text-app-accentText">
                  <Icon d={c.icon} className="h-[22px] w-[22px]" />
                </div>
                <h3 className="mt-3.5 font-bold text-app-text">{c.t}</h3>
                <p className="mt-1.5 text-sm leading-6 text-app-muted">{c.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How a deal works */}
        <section className="mt-16">
          <h2 className="text-[30px] font-bold leading-tight tracking-tight text-app-text">
            How a {siteConfig.name} deal works
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                t: "Browse and compare",
                d: "Search live listings, check subscribers, views and revenue, and compare the seller's rating and verification before you commit.",
              },
              {
                t: "Open an escrow deal",
                d: "Click Buy and pay into escrow once the seller accepts. The money is held by ChaneelSwap — it is not sent to the seller yet.",
              },
              {
                t: "Guided ownership transfer",
                d: "Our agent supervises the Brand Account handover and your inspection window. Confirm everything, and only then is the seller paid.",
              },
            ].map((st, i) => (
              <div key={st.t} className="card p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#2952FF] text-[17px] font-extrabold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-[20px] font-bold text-app-text">{st.t}</h3>
                <p className="mt-2 text-sm leading-6 text-app-muted">{st.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* What makes a deal safe */}
        <section className="mt-16">
          <h2 className="text-[30px] font-bold leading-tight tracking-tight text-app-text">
            What makes a deal here safe
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: PATHS.lock,
                t: "Security first",
                d: "Funds stay locked in escrow from payment to confirmed ownership, so neither side can walk away with both.",
              },
              {
                icon: PATHS.users,
                t: "Guided by people",
                d: "Transfers are run by agents who do this daily — not left to automated emails and hope.",
              },
              {
                icon: PATHS.play,
                t: "Made for YouTube",
                d: "Listings, checks and the transfer flow are built around how YouTube channels and Brand Accounts actually work.",
              },
              {
                icon: PATHS.chart,
                t: "Numbers you can check",
                d: "Analytics are verified during inspection, and due diligence reports document nine checks before you buy.",
              },
              {
                icon: PATHS.key,
                t: "Ownership proven",
                d: "Primary ownership moves to the buyer and is confirmed before escrow releases a single dollar.",
              },
              {
                icon: PATHS.scale,
                t: "Fair dispute handling",
                d: "If something does not match the listing, the deal record decides — with a decision normally within 7 days.",
              },
            ].map((c) => (
              <div key={c.t} className="card p-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-app-secondaryBg text-app-accentText">
                  <Icon d={c.icon} className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-[18px] font-bold text-app-text">{c.t}</h3>
                <p className="mt-2 text-sm leading-6 text-app-muted">{c.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-16 max-w-3xl">
          <h2 className="text-[30px] font-bold leading-tight tracking-tight text-app-text">
            Frequently asked questions
          </h2>
          <div className="mt-6">
            <FaqAccordion
              numbered={false}
              items={[
                {
                  q: `What is ${siteConfig.name}?`,
                  a: `${siteConfig.tagline} Buyers and sellers meet here, payments are held in escrow, and an agent supervises every ownership transfer.`,
                },
                {
                  q: `How does ${siteConfig.name} protect buyers and sellers?`,
                  a: "The buyer pays into escrow, not to the seller. The seller transfers the channel only after funds are confirmed, the buyer inspects it for 7 days, and escrow releases payment once primary ownership is confirmed.",
                },
                {
                  q: "Who runs the deals?",
                  a: "Our marketplace agents. They join the deal chat, supervise the Brand Account handover, verify the channel against its listing, and step in if a dispute is raised.",
                },
                {
                  q: "What can I buy and sell here?",
                  a: "YouTube channels — monetized, aged and niche listings — plus channel services from verified providers. Every transaction runs through the same escrow protection.",
                },
              ]}
            />
          </div>
        </section>

        {/* Solid-blue CTA */}
        <section className="mt-16 rounded-3xl bg-[#2952FF] px-6 py-10 text-white sm:px-10">
          <h2 className="max-w-xl text-[30px] font-bold leading-tight tracking-tight">
            Ready to buy or sell with protection?
          </h2>
          <p className="mt-3 max-w-xl text-[15px] leading-7 text-white/85">
            Browse verified listings, or list your channel for free — escrow and an agent are included on every deal.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/listings"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-[15px] font-semibold text-[#2952FF] transition hover:brightness-95"
            >
              Browse channels <span aria-hidden>→</span>
            </Link>
            <Link
              href="/sell"
              className="inline-flex items-center gap-2 rounded-xl border border-white/50 px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-white/10"
            >
              Start selling
            </Link>
          </div>
        </section>

        {/* Company info — small print */}
        <section className="mt-12 border-t border-app-border pt-6 text-xs leading-6 text-app-muted">
          <p>
            <strong className="font-semibold text-app-text">{siteConfig.companyName}</strong> ·{" "}
            {siteConfig.companyAddress} ·{" "}
            <a href={`mailto:${siteConfig.supportEmail}`} className="link font-semibold">
              {siteConfig.supportEmail}
            </a>{" "}
            · {siteConfig.tagline} Transfer protection: {siteConfig.transferWaitDays}-day inspection, seller payout{" "}
            {siteConfig.payoutDelayDays} days after completion.
          </p>
          <p className="mt-1.5">
            {siteConfig.name} is an independent marketplace and is not affiliated with YouTube or Google. YouTube is a
            trademark of Google LLC.
          </p>
        </section>
      </div>
    </div>
  );
}
