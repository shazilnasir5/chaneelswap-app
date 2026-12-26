"use client";

import { useState } from "react";
import Link from "next/link";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

type DealType = "standard" | "fee-only" | "instant" | "service";

const FLOWS: Record<DealType, { label: string; duration: string; intro: string; steps: { title: string; text: string }[] }> = {
  standard: {
    label: "Full Escrow",
    duration: "~7 days",
    intro: "The full protected route for buying a channel listed on ChaneelSwap.",
    steps: [
      { title: "Buyer Pays", text: "Click Buy on a listing and pay the agreed price. The money is held securely by ChaneelSwap — the seller does not receive it yet." },
      { title: "Seller Assigns Agent", text: "Within 24 hours the seller accepts the deal and assigns a ChaneelSwap escrow agent as channel owner on YouTube so the handover is supervised." },
      { title: "Buyer Inspects", text: "Our agent checks the channel matches the listing, then grants manager access to the buyer for review. Look, but do not change anything yet — editing during inspection counts as accepting it as-is." },
      { title: "7-Day Holding Period", text: "After 7 days, the agent assigns the buyer as primary owner and removes the seller's access." },
      { title: "Deal Complete", text: "Buyer receives full ownership of the channel. ChaneelSwap releases payment to the seller, credited 7 days after completion." },
    ],
  },
  "fee-only": {
    label: "Fee Only",
    duration: "~14 days",
    intro: "Already agreed a price with a seller outside ChaneelSwap? Bring the deal here and pay only the escrow fee for the same protection.",
    steps: [
      { title: "Agree your price off-platform", text: "You and the seller settle the channel price between yourselves, then open a fee-only deal on ChaneelSwap." },
      { title: "Pay only the escrow fee", text: "Instead of the full price, you pay the escrow fee. The purchase price itself moves through escrow exactly as in a standard deal." },
      { title: "Agent supervises the transfer", text: "Our agent joins the Brand Account, verifies the channel and gives you manager access for inspection." },
      { title: "Deal Complete", text: "Once ownership is yours and you confirm, the seller is paid and the deal closes with a full record in your account." },
    ],
  },
  instant: {
    label: "Instant Buy",
    duration: "~7 days",
    intro: "For pre-verified listings where the seller has already completed checks and prepared the transfer in advance.",
    steps: [
      { title: "Buyer Pays", text: "Instant Buy listings are pre-verified, so you pay the price plus the escrow fee and skip the seller-acceptance wait. The buyer covers the fee on these deals." },
      { title: "Access within minutes", text: "Transfer access is typically ready within about 5 minutes of payment, with the same inspection and agent supervision afterwards." },
      { title: "Deal Complete", text: "After the holding period and your confirmation, primary ownership is yours and escrow releases payment to the seller." },
    ],
  },
  service: {
    label: "Service Deal",
    duration: "Flexible",
    intro: "The same escrow protection applied to editing, design, SEO and other channel services.",
    steps: [
      { title: "Order and pay into escrow", text: "Place the order and pay. The seller sees the funds are secured but cannot withdraw them yet." },
      { title: "Seller delivers in the deal chat", text: "Briefs, files and the finished work are exchanged inside the deal chat, keeping a complete record." },
      { title: "Confirm delivery", text: "Check the work and confirm. If you do not respond, the order auto-completes after 3 days — so review deliveries promptly." },
      { title: "Deal Complete", text: "Escrow releases the payment to the seller. Disputes raised before confirmation are reviewed by our agent." },
    ],
  },
};

const WHY = [
  {
    title: "Buyer Protection",
    text: "Funds are held securely in escrow and only released after the channel transfer or service delivery is verified and confirmed.",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />,
  },
  {
    title: "Seller Security",
    text: "The channel is only transferred after the buyer's funds are confirmed in escrow, eliminating the risk of non-payment.",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />,
  },
  {
    title: "Expert Agents",
    text: "A dedicated escrow agent oversees every step of the deal, mediates disputes, and ensures a smooth transaction for both parties. Sellers also complete identity verification (KYC) before listing.",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />,
  },
];

export default function EscrowPage() {
  const [tab, setTab] = useState<DealType>("standard");
  const flow = FLOWS[tab];

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Escrow" }]} />
      <h1 className="mt-6 text-center text-[32px] font-bold tracking-tight text-app-text sm:text-4xl">Escrow process</h1>

      <h2 className="mt-8 text-center text-[22px] font-bold text-app-text">Choose a deal type</h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-6 text-app-muted">
        Pick a deal type to see each step of the transfer. Every deal runs through escrow — neither side ever has to
        trust the other with money or a channel first.
      </p>

      <div className="mt-6 flex flex-col items-center gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center" role="tablist" aria-label="Deal types">
        {(Object.keys(FLOWS) as DealType[]).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-semibold transition ${
              tab === k ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white dark:shadow-lg" : "border border-app-border bg-app-surface text-app-text hover:border-app-accent"
            }`}
          >
            {FLOWS[k].label}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tab === k ? "bg-white/60 text-[var(--selected-text)] dark:bg-white/25 dark:text-white" : "bg-app-surface2 text-app-muted"}`}>
              {FLOWS[k].duration}
            </span>
          </button>
        ))}
      </div>

      <p className="mx-auto mt-5 max-w-2xl text-center text-sm leading-6 text-app-muted">{flow.intro}</p>

      {/* Timeline */}
      <ol className="relative mx-auto mt-8 max-w-2xl space-y-4">
        <span aria-hidden className="absolute bottom-6 left-5 top-2 w-px bg-app-border" />
        {flow.steps.map((s, i) => {
          const last = i === flow.steps.length - 1;
          return (
            <li key={i} className="relative flex gap-4">
              <span
                className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold text-white ${
                  last ? "bg-green-500" : "bg-[#2952FF]"
                }`}
              >
                {last ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              <div className="card flex-1 p-5">
                <h3 className="font-bold text-app-text">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mx-auto mt-6 max-w-2xl rounded-xl bg-app-surface2 px-4 py-3 text-sm leading-6 text-app-muted">
        Disputes are handled inside the deal chat: our agent reviews the evidence and decides, normally within 7 days.
        Approved refunds return to your balance within 3 business days.
      </p>


      {/* Why choose escrow */}
      <section className="mx-auto mt-6 max-w-5xl">
        <h2 className="text-center text-[28px] font-bold tracking-tight text-app-text">Why Choose Escrow?</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-6 text-app-muted">
          Every transaction is protected. Here is what escrow guarantees for both buyers and sellers.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {WHY.map((c) => (
            <div key={c.title} className="card p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-app-secondaryBg text-app-accentText">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  {c.icon}
                </svg>
              </div>
              <h3 className="mt-4 text-lg font-bold text-app-text">{c.title}</h3>
              <p className="mt-2 text-sm leading-6 text-app-muted">{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Fee banner */}
      <section className="mx-auto mt-10 flex max-w-5xl flex-col items-start gap-4 rounded-2xl bg-brand-gradient p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div className="flex-1">
          <h2 className="text-xl font-bold">Simple, tiered escrow fees</h2>
          <p className="mt-1 text-sm leading-6 text-white/85">
            7% under $1,000, 5% over $1,000, 4% over $10,000, 3.5% over $20,000 — $10 minimum, paid by the
            buyer on top of the price. Sellers pay nothing. Try the calculator to see your exact numbers.
          </p>
        </div>
        <Link href="/fees" className="shrink-0 rounded-[10px] bg-white px-6 py-3 text-sm font-bold text-[#2952FF] transition hover:brightness-95">
          View fees &amp; calculator
        </Link>
      </section>

      <section className="mx-auto mt-12 max-w-3xl">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion
            items={[
              { q: "Is escrow optional?", a: "No — and that is deliberate. Every deal on ChaneelSwap runs through escrow so buyers never pay a stranger directly and sellers never hand over a channel without secured payment." },
              { q: "How long does a standard transfer take?", a: "The seller has 24 hours to accept and invite our agent. After that, the 7-day inspection window runs alongside YouTube's ownership waiting period, so most standard deals complete in about a week." },
              { q: "What counts as accepting the channel?", a: "Confirming in the deal, or making any change to the channel during inspection (editing videos, settings or branding). Inspect first; make it yours after ownership completes." },
              { q: "How are disputes decided?", a: "Raise the issue in the deal chat with evidence. Our agent reviews the listing, analytics and chat record, then decides — normally within 7 days. Approved refunds go back to your balance within 3 business days." },
              { q: "How do top-ups and withdrawals work?", a: "Balances can be topped up by card or crypto. Withdrawals require completed identity verification (KYC) and are processed within about 48 hours." },
            ]}
          />
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-3xl text-center">
        <h2 className="text-[26px] font-bold tracking-tight text-app-text">Ready to Start a Secure Deal?</h2>
        <p className="mx-auto mt-2 max-w-xl text-[15px] leading-6 text-app-muted">
          Browse YouTube channels for sale or list your own. Every transaction is protected by ChaneelSwap escrow.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/listings" className="btn-primary !px-7 !py-3">Browse Channels</Link>
          <Link href="/fees" className="btn-outline !px-7 !py-3">View Fees</Link>
        </div>
      </section>
    </div>
  );
}
