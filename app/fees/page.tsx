"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { calculateFee, formatUsd } from "@/lib/config";
import { useStore } from "@/lib/store";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

/** Tier card label, e.g. "All deals" / "Deals over $1,000". */
function tierCardLabel(over: number): string {
  return over > 0 ? `Deals over $${over.toLocaleString("en-US")}` : "All deals";
}

/** Calculator chip range label, e.g. "$0–$999" / "$20K+". */
function tierRangeLabel(over: number, nextOver?: number): string {
  const fmt = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);
  if (nextOver === undefined) return `${fmt(over)}+`;
  return `${fmt(over)}–$${(nextOver - 1).toLocaleString("en-US")}`;
}

export default function FeesPage() {
  const { db } = useStore();
  const { feeTiers, minFee } = db.settings;
  const [price, setPrice] = useState("500");

  const calc = useMemo(() => {
    const p = Math.max(0, Number(price) || 0);
    const b = calculateFee(p, { tiers: feeTiers, minFee });
    return { price: p, rate: b.rate, fee: b.fee, buyerTotal: b.buyerTotal };
  }, [price, feeTiers, minFee]);
  const tiersAsc = [...feeTiers].sort((a, b) => a.over - b.over);

  return (
    <div>
      <div className="mx-auto max-w-site px-6 pt-5 sm:pt-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Fees" }]} />

      <h1 className="mt-8 text-center text-[24px] font-bold leading-tight tracking-tight text-app-text lg:mt-6 lg:text-[31.8px]">
        Escrow fees
      </h1>

      <h2 className="mt-8 text-center text-[18px] font-bold text-app-text lg:mt-5 lg:text-[15.9px]">
        Commission tiers
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-6 text-app-muted">
        Bigger deals pay a lower rate — it is applied automatically.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-5 lg:grid-cols-4">
        {tiersAsc.map((t) => (
          <div key={t.over} className="card px-4 py-6 text-center">
            <div className="text-4xl font-extrabold text-app-accentText">{t.percent}%</div>
            <div className="mt-1.5 text-sm text-app-muted">{tierCardLabel(t.over)}</div>
          </div>
        ))}
      </div>
      <p className="mt-5 text-center text-[15px] text-app-muted">
        Minimum fee: <strong className="font-bold text-app-text">{formatUsd(minFee)} per transaction</strong>
      </p>

      </div>

      {/* Fee calculator (full-bleed tinted band) */}
      <section className="mt-12 bg-app-surface2 px-6 py-10 lg:mt-10 lg:py-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-[30px] font-bold leading-tight tracking-tight text-app-text lg:text-[31.8px]">
            Fee Calculator
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-6 text-app-muted">
            Enter your deal value to see the exact fee instantly.
          </p>

          <div className="card mt-6 p-5 sm:p-6">
            <label htmlFor="fee-price" className="flex items-center gap-2 text-[15px] font-semibold text-app-text">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-app-accentText" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.25 2.25 0 113.182 3.182L7.5 19.213l-4.5 1.5 1.5-4.5L16.862 3.487z" />
              </svg>
              Enter your deal value
            </label>
            <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-app-border bg-transparent px-4 py-3 transition focus-within:border-app-accent">
              <span className="text-[30px] font-bold leading-none text-app-muted">$</span>
              <input
                id="fee-price"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                className="min-w-0 flex-1 border-0 bg-transparent text-[30px] font-bold leading-none text-app-text outline-none placeholder:text-app-muted"
                placeholder="500"
              />
              <span className="text-sm font-semibold text-app-muted">USD</span>
            </div>
            <p className="mt-2 text-sm text-app-muted">Type any amount to see your exact commission and escrow fee.</p>

            <div className="mt-5 grid grid-cols-2 overflow-hidden rounded-2xl bg-app-surface2">
              <div className="px-4 py-5 text-center">
                <div className="text-sm text-app-muted">Commission rate</div>
                <div className="mt-1 text-3xl font-extrabold text-app-accentText">{calc.rate.toFixed(1)}%</div>
              </div>
              <div className="border-l border-app-border px-4 py-5 text-center">
                <div className="text-sm text-app-muted">Escrow fee</div>
                <div className="mt-1 text-3xl font-extrabold text-app-text">{formatUsd(calc.fee)}</div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2.5">
              {tiersAsc.map((t, i) => (
                <div
                  key={t.over}
                  className={`rounded-xl px-2 py-3 text-center transition ${
                    calc.rate === t.percent ? "border border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white dark:shadow-lg" : "bg-app-surface2 text-app-text"
                  }`}
                >
                  <span className="block text-xl font-extrabold">{t.percent}%</span>
                  <span className={`mt-0.5 block text-xs ${calc.rate === t.percent ? "text-app-muted dark:text-white/85" : "text-app-muted"}`}>
                    {tierRangeLabel(t.over, tiersAsc[i + 1]?.over)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-site px-6 pb-4">
      {/* FAQ */}
      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-center text-[30px] font-bold leading-tight tracking-tight text-app-text">
          Common Questions About Fees
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-[15px] text-app-muted">
          Everything you need to know before you start a deal.
        </p>
        <div className="mt-6">
          <FaqAccordion
            numbered={false}
            items={[
              {
                q: "What are ChaneelSwap's escrow fees?",
                a: `Four amount tiers: ${tiersAsc.map((t) => `${t.percent}% on ${tierCardLabel(t.over).toLowerCase()}`).join(", ")}. The minimum fee is ${formatUsd(minFee)} per transaction, paid by the buyer on top of the price.`,
              },
              {
                q: "What is the escrow fee on ChaneelSwap?",
                a: `It is the commission for holding your payment safely and running the transfer with an agent. The rate depends on the deal size — from ${tiersAsc[tiersAsc.length - 1]?.percent}% on the largest deals to ${tiersAsc[0]?.percent}% on smaller ones — and the buyer pays it on top of the channel price, so the seller receives the full listed amount.`,
              },
              {
                q: "How is the fee calculated?",
                a: `The fee is the deal price multiplied by the rate for its amount tier, with a ${formatUsd(minFee)} minimum. For example, on a $500 channel the buyer pays ${formatUsd(calculateFee(500, { tiers: feeTiers, minFee }).fee)} on top of the price. Use the calculator above for any amount.`,
              },
              {
                q: "Who pays the escrow fee — buyer or seller?",
                a: "The buyer pays the escrow fee on top of the channel price. Sellers pay nothing — listing is free and the seller receives the full listed price.",
              },
              {
                q: "Is there a minimum escrow fee?",
                a: `Yes — ${formatUsd(minFee)} per transaction. Small deals pay the minimum even when the percentage works out lower, so the full escrow protection always applies.`,
              },
              {
                q: "What does the escrow fee cover?",
                a: "Payment protection, an agent-supervised transfer, the inspection window, and dispute support. Your money is held by ChaneelSwap and only released after ownership is confirmed.",
              },
              {
                q: "Are there any additional hidden fees?",
                a: "No. The escrow fee shown before you confirm a deal is the fee you pay. Optional extras — like a due diligence report or listing promotions — are always priced separately and only if you choose them.",
              },
            ]}
          />
        </div>
      </section>

      {/* Why escrow */}
      <section className="mx-auto mt-14 max-w-5xl">
        <h2 className="text-center text-[30px] font-bold tracking-tight text-app-text">Why Use Escrow?</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-[15px] leading-6 text-app-muted">
          Escrow protects every party in a high-value transaction. Here is what the fee pays for.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              title: "Buyer Protection",
              text: "Funds are held securely in escrow and only released after you confirm the channel transfer is complete and meets all agreed conditions.",
              icon: (
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              ),
            },
            {
              title: "Seller Security",
              text: "You only transfer the channel after the buyer's funds are confirmed in escrow, eliminating the risk of non-payment.",
              icon: (
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              ),
            },
            {
              title: "Dispute Resolution",
              text: "If any issue arises during the deal, our team steps in to mediate and resolve disputes, protecting both parties.",
              icon: (
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
              ),
            },
          ].map((c) => (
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

      {/* Explore */}
      <section className="mx-auto mt-14 max-w-3xl text-center">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">Explore More on ChaneelSwap</h2>
        <p className="mx-auto mt-2 max-w-xl text-[15px] leading-6 text-app-muted">
          Ready to put these fees to work? Learn how escrow protects your deal, browse channels for sale, or list your
          own YouTube channel.
        </p>
        <div className="mt-5 flex flex-col items-center gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center">
          <Link href="/escrow" className="btn-outline !rounded-full">How escrow deals work</Link>
          <Link href="/buy/aged" className="btn-outline !rounded-full">Browse aged YouTube channels</Link>
          <Link href="/buy/monetized" className="btn-outline !rounded-full">Browse monetized YouTube channels</Link>
          <Link href="/sell" className="btn-outline !rounded-full">Start selling your channel</Link>
        </div>
      </section>
      </div>
    </div>
  );
}
