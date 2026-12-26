"use client";

import Link from "next/link";
import { siteConfig } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

const STEPS = [
  {
    title: "Find a channel that fits your plan",
    text: "Browse by subscriber size, monetization or niche. Check the last 28 days of views, monthly revenue, audience language and the seller's rating — recent performance matters more than the headline subscriber count.",
  },
  {
    title: "Start a deal and talk to the seller",
    text: "Click Buy (or Text Seller) and sign in. A deal opens with a private chat where the seller shares full analytics screenshots and answers your questions before any money moves.",
  },
  {
    title: "Pay into escrow",
    text: "Once the seller accepts, you pay the agreed price into escrow. The money is held by ChaneelSwap — the seller cannot touch it yet. On Instant Buy listings, access is typically ready within minutes.",
  },
  {
    title: "Our agent verifies and supervises",
    text: "The seller invites a ChaneelSwap agent into the channel's Brand Account within 24 hours. The agent checks the channel matches its listing, then you receive manager access.",
  },
  {
    title: "Inspect for 7 days",
    text: "Review analytics, videos and settings with manager access. Look carefully but do not edit anything — any change during inspection counts as accepting the channel as-is.",
  },
  {
    title: "Take ownership and confirm",
    text: "Primary ownership transfers to you. Link your AdSense, secure the account, then confirm in the deal. Escrow releases the payment to the seller, credited 7 days after completion.",
  },
];

export default function HowToBuyPage() {
  return (
    <div className="mx-auto max-w-site px-4 py-8 sm:px-6">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "How to Buy" }]} />

      <section className="mt-6 overflow-hidden rounded-3xl bg-hero-gradient px-6 py-12 sm:px-10">
        <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight text-app-text sm:text-4xl">
          How to Buy a YouTube Channel on {siteConfig.name}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-app-muted">
          Every purchase runs through escrow with an agent-supervised transfer and a 7-day inspection, so you verify
          the channel before your money is released. Here is the full journey, step by step.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/listings" className="btn-primary !px-7 !py-3">Browse channels</Link>
          <Link href="/tools/channel-price-calculator" className="btn-calc !px-7 !py-3">Price calculator</Link>
        </div>
      </section>

      {/* Steps */}
      <h2 className="mt-14 text-[26px] font-bold tracking-tight text-app-text">How to Buy a YouTube Channel</h2>
      <div className="rounded-2xl bg-[#2952FF] px-5 py-4 text-[15px] font-semibold leading-6 text-white">
        Buy a YouTube channel in 3 simple steps — with escrow protection and full support
      </div>
      <ol className="relative mt-6 space-y-5">
        <span aria-hidden className="absolute bottom-8 left-[21px] top-3 w-px bg-app-border" />
        {[
          { t: "Choose a YouTube channel, click “Buy” and fill out your details.", d: "Browse by subscriber size, monetization or niche. Check the last 28 days of views, monthly revenue, audience language and the seller's rating." },
          { t: "Pay securely after the seller accepts. Funds are held in ChaneelSwap escrow — zero risk.", d: "The money is held by ChaneelSwap, not sent to the seller. Our agent verifies the channel and gives you manager access to inspect it." },
          { t: "Accept the channel invitation via Google Brand Account and start using it immediately.", d: "After the 7-day inspection, primary ownership transfers to you. Confirm in the deal and escrow releases the payment to the seller." },
        ].map((s, i) => (
          <li key={i} className="relative flex gap-4">
            <span className="z-10 mt-4 h-3 w-3 shrink-0 translate-x-[15px] rounded-full bg-[#2952FF]" aria-hidden />
            <div className="card flex-1 p-5">
              <p className="text-[15px] font-semibold leading-6 text-app-text">{s.t}</p>
              <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 text-[24px] font-bold tracking-tight text-app-text">The Buying Process in Detail</h2>
      <ol className="mt-5 space-y-4">
        {STEPS.map((s, i) => (
          <li key={i} className="panel flex gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-app-secondaryBg text-lg font-extrabold text-app-accentText">
              {i + 1}
            </span>
            <div>
              <h3 className="font-bold text-app-text">{s.title}</h3>
              <p className="mt-1 text-sm leading-6 text-app-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Deal types */}
      <h2 className="mt-14 text-2xl font-bold tracking-tight text-app-text">Ways to Buy</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Standard Buy", d: "The seller accepts your deal first, then you pay into escrow. The fee comes from the seller's proceeds by default. Best for most purchases." },
          { t: "Instant Buy", d: "Pre-verified listings prepared for transfer in advance — access within minutes of payment. The buyer covers the escrow fee on these deals." },
          { t: "Fee-Only Deal", d: "Already agreed a price with a seller elsewhere? Bring the deal to ChaneelSwap and pay only the escrow fee for the same supervised protection." },
        ].map((c) => (
          <div key={c.t} className="panel">
            <h3 className="font-bold text-app-text">{c.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{c.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-app-muted">
        Full flows for each deal type are on the <Link href="/escrow" className="link font-semibold">Escrow page</Link>,
        and exact fee numbers are on the <Link href="/fees" className="link font-semibold">Fees page</Link>.
      </p>

      {/* Buyer checklist */}
      <section className="panel mt-14">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Before You Pay: Buyer Checklist</h2>
        <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm leading-6 text-app-text/90 sm:grid-cols-2">
          <li>✓ Views and watch time for the last 28 days and 12 months</li>
          <li>✓ Revenue stability across several months, not one spike</li>
          <li>✓ Audience geography matches the claimed RPM</li>
          <li>✓ No active strikes or reused-content warnings</li>
          <li>✓ Upload rhythm is consistent and recent</li>
          <li>✓ Seller rating and completed-deal history look solid</li>
          <li>✓ Price sits inside the calculator's fair range</li>
          <li>✓ Due diligence ordered for larger purchases (free at $500+ monetized)</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/due-diligence" className="btn-primary">Due diligence reports</Link>
          <Link href="/blog/seven-checks-before-buying-a-channel" className="btn-secondary">Read the 7-checks guide</Link>
        </div>
      </section>

      {/* Safety */}
      <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Never pay outside escrow", d: "If a seller asks for direct payment, stop and report it in the deal chat. Direct payments have no inspection, no agent and no refund route." },
          { t: "Inspect before you edit", d: "During the 7-day window, review everything and change nothing. Editing counts as acceptance — make the channel yours after ownership completes." },
          { t: "Disputes are decided on evidence", d: "Raise problems in the deal chat with screenshots and analytics. Our agent reviews and decides, normally within 7 days; approved refunds return to your balance in 3 business days." },
        ].map((c) => (
          <div key={c.t} className="panel">
            <h3 className="font-bold text-app-text">{c.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{c.d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion
            items={[
              { q: "How long does buying a channel take?", a: "The seller has 24 hours to accept and invite our agent. The 7-day inspection then runs alongside YouTube's ownership waiting period, so most standard deals complete in about a week. Instant Buy listings can give access within minutes." },
              { q: "What fees will I pay as a buyer?", a: "As the buyer you pay the escrow fee on top of the channel price: 7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, with a $10 minimum. The seller receives the full listed price — listing and selling are free." },
              { q: "Can I negotiate the price?", a: "Yes. Use the deal chat to discuss price and terms with the seller before paying. The price calculator gives you a fair range to negotiate from." },
              { q: "What if the channel does not match the listing?", a: "Raise it during inspection with evidence. Our agent reviews the listing, analytics and chat record, can pause the transfer, and refunds are returned to your balance when a claim is upheld." },
              { q: "What should I do immediately after buying?", a: "Link your own AdSense during the handover, update passwords and recovery options once primary ownership is yours, introduce yourself to the audience, and keep the niche and upload rhythm steady for the first weeks." },
            ]}
          />
        </div>
      </section>

      <section className="panel mt-14 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-app-text">Ready to find your channel?</h2>
          <p className="mt-1 text-sm leading-6 text-app-muted">Browse verified listings by size, monetization and niche — every deal escrow-protected.</p>
        </div>
        <Link href="/listings" className="btn-primary shrink-0 !px-7 !py-3">Browse channels</Link>
      </section>
    </div>
  );
}
