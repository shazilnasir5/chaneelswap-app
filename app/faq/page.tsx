"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

const CATEGORIES = ["All", "Buyers", "Sellers", "Services", "Safety", "Promotions", "Payments", "Referral", "Rules", "Tips"] as const;
type Category = (typeof CATEGORIES)[number];

interface QA {
  cat: Exclude<Category, "All">;
  q: string;
  a: string;
}

const QAS: QA[] = [
  // Buyers
  { cat: "Buyers", q: "How do I buy a YouTube channel on ChaneelSwap?", a: "Open a listing, review the metrics and seller rating, then click Buy. Sign in or create an account, and a deal opens with the seller. Once they accept, you pay into escrow and our agent supervises the transfer until the channel is fully yours." },
  { cat: "Buyers", q: "Can I see the channel link and full analytics before paying?", a: "Signed-in members can reveal the channel link from the listing page. Full analytics screenshots are shared privately in the deal chat, and during inspection you receive manager access to check everything live before ownership completes." },
  { cat: "Buyers", q: "What is the 7-day inspection period?", a: "After payment enters escrow and our agent verifies the channel, you get manager access for 7 days to review content, analytics and settings. Do not edit anything during inspection — any change counts as accepting the channel as-is." },
  { cat: "Buyers", q: "What is Instant Buy?", a: "Instant Buy listings are pre-verified and prepared for transfer in advance, so access is typically ready within minutes of payment. Because the seller did the preparation upfront, the buyer covers the escrow fee on these deals." },
  { cat: "Buyers", q: "How much should I pay for a channel?", a: "Monetized channels usually trade around 24–36 times monthly revenue, adjusted for niche, audience geography, growth and strike history. Our Channel Price Calculator applies the same factors so you can sanity-check any asking price." },
  // Sellers
  { cat: "Sellers", q: "How do I sell my channel?", a: "Use your ChaneelSwap account, complete identity verification, then submit your listing with channel details and an analytics screenshot. Our team reviews it, and once approved it goes live for buyers. Listing is free." },
  { cat: "Sellers", q: "When do I get paid as a seller?", a: "After the transfer completes and the buyer confirms full ownership, escrow releases your payment, credited 7 days after completion. You never hand over the channel before the buyer's money is secured." },
  { cat: "Sellers", q: "What do I need to provide to list?", a: "Channel name, niche, language and country, subscriber count, monthly revenue and views, monetization status, your asking price, a short description and an analytics screenshot. Identity verification (KYC) is required before listing." },
  { cat: "Sellers", q: "Can I sell a channel that is not monetized?", a: "Yes. Non-monetized channels sell on audience size, niche and growth trend. Buyers often look for channels close to the Partner Program thresholds, so mention watch hours and recent growth in your description." },
  // Services
  { cat: "Services", q: "What services can I buy here?", a: "Video editing, thumbnails, channel promotion strategy, SEO and optimization, script writing, voice over, channel management, play button guidance, channel design and more — all ordered through escrow-protected service deals." },
  { cat: "Services", q: "How does a service deal work?", a: "You order and pay into escrow, share requirements in the deal chat, and the seller delivers there. Confirm delivery to release payment; orders auto-complete after 3 days without a dispute, so review work promptly." },
  { cat: "Services", q: "Can I sell my own services?", a: "Yes. Editors, designers, writers and strategists can list services and get paid through the same escrow system. Start from the Sell page and choose the service option." },
  // Safety
  { cat: "Safety", q: "How does escrow protect me?", a: "The buyer's payment is held by ChaneelSwap, not sent to the seller. An agent supervises the Brand Account transfer, the buyer inspects for 7 days, and money moves only after ownership is confirmed. Neither side ever has to go first on trust." },
  { cat: "Safety", q: "Are sellers verified?", a: "Sellers complete identity verification (KYC) before listing. Listings can also carry a Verified badge when a due diligence report has checked ownership, strikes and analytics authenticity." },
  { cat: "Safety", q: "What happens if a channel does not match its listing?", a: "Raise it in the deal chat during inspection with evidence. Our agent reviews the listing, analytics and chat record, can pause the transfer, and refunds are returned to your balance when a claim is upheld." },
  { cat: "Safety", q: "Should I ever pay a seller directly?", a: "No. Deals arranged outside escrow have no protection — no agent, no inspection, no refund route. If a seller asks you to pay outside ChaneelSwap, report it in the deal chat instead." },
  // Promotions
  { cat: "Promotions", q: "What promotion tools can sellers buy?", a: "Be in Top places a listing in the recommended rotation for $20 over 7 days. MAX FIRE ($100) pins a listing above all others and includes a free Performance Score Review plus 5 days of Good Price. Good Price alone is $10 for 5 days, a Performance Score Review is $15, and Auto-Update is $15 for 5 days." },
  { cat: "Promotions", q: "What does a Performance Score Review do?", a: "Our team scores your listing's presentation and metrics. Listings scoring 80 or higher rank above unreviewed ones, and the review tells you exactly what to improve — title, description, analytics freshness or price." },
  { cat: "Promotions", q: "How are listings ranked?", a: "Paid promotions come first (pinned, then recommended rotation), followed by performance score, then recency. Verified and Instant Buy listings also surface through their own filters." },
  // Payments
  { cat: "Payments", q: "What are the escrow fees?", a: "The fee depends on the deal amount: 7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, with a $10 minimum. The buyer pays it on top of the price; sellers pay nothing. The fees page has a calculator." },
  { cat: "Payments", q: "How do I add funds and withdraw?", a: "Balances can be topped up by card or crypto. Withdrawals require completed identity verification and are processed within about 48 hours." },
  { cat: "Payments", q: "How do refunds work?", a: "If a dispute is decided in your favour, the refund returns to your ChaneelSwap balance within 3 business days. From there you can reuse it on another deal or withdraw it." },
  // Referral
  { cat: "Referral", q: "How does the Ambassador Program work?", a: "Ambassadors earn commission on deals completed by people they refer: 5% at Standard, 7% Silver, 10% Gold and 12% Platinum, based on referral volume. See the Ambassador Program page for tiers and an earnings calculator." },
  { cat: "Referral", q: "When are referral commissions paid?", a: "Commissions are credited after the referred deal completes and its escrow settles, then they follow the normal withdrawal process with identity verification." },
  // Rules
  { cat: "Rules", q: "What channels cannot be sold here?", a: "Channels with active strikes that block transfer, channels built on reused or stolen content, and channels the seller does not fully own cannot be listed. Every listing is reviewed before it goes live." },
  { cat: "Rules", q: "What counts as accepting a channel during inspection?", a: "Confirming in the deal — or making any change to the channel, such as editing videos, settings or branding. Inspect first and customise only after primary ownership is yours." },
  { cat: "Rules", q: "Can I resell a channel I bought here?", a: "Yes, once the transfer is fully complete and the channel is yours. List it like any other channel; your purchase history on ChaneelSwap also strengthens your seller profile." },
  // Tips
  { cat: "Tips", q: "What should I check before buying a monetized channel?", a: "Revenue stability over 12 months, audience geography versus claimed RPM, strike history, upload consistency and whether views depend on one viral video. A due diligence report covers all of these — free for monetized listings at $500+." },
  { cat: "Tips", q: "How can I price my channel to sell faster?", a: "Price against real monthly revenue (24–36× is the usual band), keep analytics fresh with Auto-Update, write a description that names the niche and audience clearly, and consider a Performance Score Review to fix weak spots." },
  { cat: "Tips", q: "What should I do right after buying a channel?", a: "Keep the niche and upload rhythm steady for the first weeks, introduce yourself to the audience, link your own AdSense during the handover, and change passwords and recovery options once primary ownership is yours." },
];

export default function FaqPage() {
  const [cat, setCat] = useState<Category>("All");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    return QAS.filter((x) => {
      if (cat !== "All" && x.cat !== cat) return false;
      if (query && !`${x.q} ${x.a}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [cat, query]);

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "FAQ" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">Frequently Asked Questions</h1>
      <p className="mx-auto mt-3 max-w-2xl text-center text-[15px] leading-7 text-app-muted">
        Answers about buying, selling, services, safety, fees and more.
      </p>

      <div className="no-scrollbar -mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${cat === c ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]" : "border-app-border bg-app-surface text-app-text hover:border-app-accent"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <input
        className="input mt-3 !py-2.5 sm:max-w-sm"
        placeholder="Search questions…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search questions"
      />

      <div className="mx-auto mt-7 max-w-3xl">
        {visible.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="font-semibold text-app-text">No questions match</p>
            <p className="mt-1 text-sm text-app-muted">Try a different category or search term.</p>
          </div>
        ) : (
          <FaqAccordion
            items={visible.map((x) => ({
              q: x.q,
              a: (
                <>
                  <span className="badge tag-niche mb-2">{x.cat}</span>
                  <span className="block">{x.a}</span>
                </>
              ),
            }))}
          />
        )}
      </div>

      <section className="panel mx-auto mt-12 max-w-3xl text-center">
        <h2 className="text-xl font-bold text-app-text">Still need help?</h2>
        <p className="mt-1.5 text-sm leading-6 text-app-muted">
          Deal-specific questions are fastest inside your deal chat, where our agent can see the full context. For
          everything else, start with the guides below.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link href="/how-to-buy" className="btn-primary">How to buy</Link>
          <Link href="/escrow" className="btn-secondary">Escrow explained</Link>
          <Link href="/fees" className="btn-outline">Fees &amp; calculator</Link>
        </div>
      </section>
    </div>
  );
}
