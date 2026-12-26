"use client";

import Link from "next/link";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

const TOOLS = [
  {
    href: "/tools/channel-price-calculator",
    title: "Channel Price Calculator",
    text: "Estimate the fair sale price of a YouTube channel instantly — from subscribers, revenue, views, niche, audience geography, age and strikes, with a full factor breakdown.",
    cta: "Open",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />,
  },
  {
    href: "/tools/youtube-money-calculator",
    title: "YouTube Money Calculator",
    text: "Estimate potential revenue for YouTube channels. Pick long-form or Shorts, choose a niche RPM, and see daily, weekly, monthly and yearly earnings.",
    cta: "Open",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />,
  },
  {
    href: "/fees",
    title: "Escrow Fee Calculator",
    text: "See exactly what a deal costs — 7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, $10 minimum, paid by the buyer.",
    cta: "Open",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 15.75V18m-7.5-6.75h.008v.008H8.25v-.008zm0 2.25h.008v.008H8.25v-.008zm0 2.25h.008v.008H8.25v-.008zm0 2.25h.008v.008H8.25v-.008zm2.498-6.75h.007v.008h-.007v-.008zm0 2.25h.007v.008h-.007v-.008zm0 2.25h.007v.008h-.007v-.008zm0 2.25h.007v.008h-.007v-.008zm2.504-6.75h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008v-.008zm2.498-6.75h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008v-.008zM8.25 6h7.5v2.25h-7.5V6zM12 2.25c-1.892 0-3.758.11-5.593.322C5.307 2.7 4.5 3.65 4.5 4.757V19.5a2.25 2.25 0 002.25 2.25h10.5a2.25 2.25 0 002.25-2.25V4.757c0-1.108-.806-2.057-1.907-2.185A48.507 48.507 0 0012 2.25z" />,
  },
  {
    href: "/due-diligence",
    title: "Due Diligence Report",
    text: "A nine-section check of ownership, strikes, analytics authenticity and revenue consistency, delivered within 24 hours. Free for monetized listings at $500+.",
    cta: "Open",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />,
  },
];

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Tools" }]} />
      <div className="mt-5 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
          </svg>
        </span>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-app-text sm:text-4xl">Free YouTube Creator Tools</h1>
      </div>
      <p className="mt-3 max-w-3xl text-[15px] leading-7 text-app-muted">
        Free tools for YouTube channel sellers, buyers and creators — channel valuation, RPM calculator and more. No
        signup required.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        {TOOLS.map((t) => (
          <div key={t.href} className="card flex flex-col p-6">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#2952FF] text-white">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                {t.icon}
              </svg>
            </span>
            <h2 className="mt-4 text-xl font-bold text-app-text">{t.title}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-app-muted">{t.text}</p>
            <Link href={t.href} className="btn-calc mt-5 self-start !px-6">{t.cta}</Link>
          </div>
        ))}
      </div>

      <section className="mx-auto mt-12 max-w-3xl">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">What are ChaneelSwap&apos;s free YouTube tools?</h2>
        <div className="mt-3 space-y-3 text-[15px] leading-7 text-app-muted">
          <p>
            Our free creator toolkit is a growing collection of web-based utilities built for people who buy, sell and
            grow YouTube channels. Every tool runs in your browser — no signup, no installation and no credit card.
          </p>
          <p>
            Sellers use the Channel Price Calculator to benchmark a realistic sale price against the same factors our
            team applies when reviewing listings. Buyers use the Money Calculator and fee calculator to stress-test
            income assumptions and deal costs before committing.
          </p>
        </div>
        <h2 className="mt-8 text-[24px] font-bold tracking-tight text-app-text">Which YouTube tool should I use?</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-7 text-app-muted">
          <li>Selling a channel → <Link href="/tools/channel-price-calculator" className="link font-semibold">Channel Price Calculator</Link></li>
          <li>Calculating potential monthly revenue → <Link href="/tools/youtube-money-calculator" className="link font-semibold">YouTube Money Calculator</Link></li>
          <li>Working out deal costs → <Link href="/fees" className="link font-semibold">Escrow Fee Calculator</Link></li>
          <li>Checking a channel before buying → <Link href="/due-diligence" className="link font-semibold">Due Diligence Report</Link></li>
        </ul>
      </section>

      <section className="mx-auto mt-12 max-w-3xl">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion
            items={[
              { q: "Are these calculators free?", a: "Yes. Both calculators are free and need no account. They use the same valuation factors our team applies when reviewing listings." },
              { q: "How accurate is the channel price estimate?", a: "It gives a fair range, not a guaranteed sale price. Real deals also depend on brand-deal potential, content quality and negotiation — but an asking price far outside the range should be questioned." },
              { q: "What is RPM?", a: "RPM is revenue per 1,000 views — what the creator actually earns after YouTube's share. Finance and tech audiences in high-income countries produce far higher RPMs than entertainment Shorts." },
              { q: "Why does audience geography change a channel's value?", a: "Advertisers pay more to reach viewers in the US, UK, Canada, Australia and the Gulf. The same view count from those regions can be worth 30% more — or, from low-ad-spend regions, about 20% less." },
              { q: "What should I do after calculating?", a: "Sellers: set your price inside the range and list for free. Buyers: compare the range with live listings, then start an escrow-protected deal on the channel that fits." },
            ]}
          />
        </div>
      </section>

      <div className="mx-auto mt-10 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-lg font-bold text-app-text">Ready to buy a monetized YouTube channel?</h3>
          <Link href="/buy/monetized" className="btn-primary mt-4">Browse channels</Link>
        </div>
        <div className="card p-6">
          <h3 className="text-lg font-bold text-app-text">Looking for growth services?</h3>
          <Link href="/services" className="btn-primary mt-4">Explore services</Link>
        </div>
      </div>
    </div>
  );
}
