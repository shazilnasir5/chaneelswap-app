"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  PROMOTION_CATALOG,
  PROMOTION_TYPES,
  SERVICE_CATEGORIES,
  calculateFee,
  countries,
  formatUsd,
  languages,
  niches,
  siteConfig,
} from "@/lib/config";
import type { PromotionType } from "@/lib/types";
import { useStore } from "@/lib/store";
import { uploadChannelArt } from "@/lib/storage";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import { Breadcrumb } from "../buy/ui";
import ThemedSelect from "../../components/ThemedSelect";

const SUB_TABLE: { subs: string; nonMon: string; mon: string }[] = [
  { subs: "1,000", nonMon: "$25 – $70", mon: "$60 – $140" },
  { subs: "5,000", nonMon: "$120 – $350", mon: "$300 – $700" },
  { subs: "10,000", nonMon: "$250 – $700", mon: "$600 – $1,400" },
  { subs: "25,000", nonMon: "$600 – $1,750", mon: "$1,500 – $3,500" },
  { subs: "50,000", nonMon: "$1,250 – $3,500", mon: "$3,000 – $7,000" },
  { subs: "100,000", nonMon: "$2,500 – $7,000", mon: "$6,000 – $14,000" },
  { subs: "250,000", nonMon: "$6,000 – $17,500", mon: "$15,000 – $35,000" },
  { subs: "500,000", nonMon: "$12,500 – $35,000", mon: "$30,000 – $70,000" },
  { subs: "1,000,000", nonMon: "$25,000 – $70,000", mon: "$60,000 – $140,000" },
  { subs: "2,000,000+", nonMon: "$50,000 – $140,000", mon: "$120,000 – $280,000" },
];

const PROMO_BADGES: Record<PromotionType, string> = {
  recommended: "Recommended",
  max_fire: "Pinned",
  good_price: "Good price",
  performance_review: "Score 80+",
  auto_update: "Fresh metrics",
};

/* ---------- Inline icons (stroke style, matches reference tiles) ---------- */

function MonitorPlayIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden>
      <rect x="2.5" y="4" width="19" height="13" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 8.2v4.6l4-2.3-4-2.3Z" />
      <path strokeLinecap="round" d="M9 20.5h6M12 17v3.5" />
    </svg>
  );
}

function BriefcaseIcon({ className = "h-7 w-7" }: { className?: string }) {
  // Vertical suitcase glyph (tall body, top handle, twin straps) per reference.
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 7V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2V7" />
      <rect x="2.5" y="7" width="19" height="13" rx="2.2" />
      <path strokeLinecap="round" d="M7.5 7v13M16.5 7v13" />
    </svg>
  );
}

function DocumentIcon({ className = "h-[38px] w-[38px]" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 3v4h4M9.5 12h5M9.5 15.5h5" />
    </svg>
  );
}

function ClockIcon({ className = "h-[38px] w-[38px]" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l3 2" />
    </svg>
  );
}

function ShieldCheckIcon({ className = "h-[38px] w-[38px]" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.7" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 2.5V11c0 4.6-3 8.1-7 9.5C8 19.1 5 15.6 5 11V5.5L12 3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 11.5l2.2 2.2L15.5 9.5" />
    </svg>
  );
}

const SELLER_STEPS = [
  {
    icon: <DocumentIcon />,
    lead: "Create a listing",
    rest: " and add your channel details — most sellers are done in under three minutes.",
  },
  {
    icon: <ClockIcon />,
    lead: "Accept a buyer's offer",
    rest: " and follow the guided transfer steps, with our escrow agent alongside you.",
  },
  {
    icon: <ShieldCheckIcon />,
    lead: "Get paid",
    rest: " once the deal is complete. Your money stays secured in ChaneelSwap escrow until then.",
  },
];

const SELLER_FAQS = [
  {
    q: "Can I sell my YouTube channel?",
    a: "Yes. Channels on ChaneelSwap change hands through a supervised Brand Account ownership transfer, so the channel, its subscribers and its history move to the buyer intact. Every seller completes a quick identity check first, and listing your channel costs nothing.",
  },
  {
    q: "How long does it take to sell a YouTube channel?",
    a: "That depends on your niche, price and how active your channel is — well-priced channels in popular niches move fastest. Once a buyer pays into escrow, the transfer itself includes YouTube's 7-day ownership waiting period, and your payout is credited 7 days after the deal completes.",
  },
  {
    q: "How much does it cost to sell a channel on ChaneelSwap?",
    a: "Listing and selling are completely free — no subscription, no listing fee, and no commission taken from you. The buyer pays the escrow fee on top of your price: 7% under $1,000, 5% over $1,000, 4% over $10,000 and 3.5% over $20,000, with a $10 minimum. You receive your full asking price.",
  },
  {
    q: "How do I know my payment is safe when selling my channel?",
    a: "The buyer pays into escrow before any transfer begins, so the money is already secured before you hand anything over. Our agent supervises the ownership change, the buyer gets a 7-day inspection period to confirm full control, and only then is your payment released.",
  },
  {
    q: "What information do I need to list my channel for sale?",
    a: "Your channel name, niche, language and country, subscriber count, monthly revenue and views, whether it is monetized, your asking price and a short description. An analytics screenshot helps buyers trust your numbers, and you will complete identity verification before your first listing can be submitted.",
  },
];

export default function SellPage() {
  const store = useStore();
  const { user, createListing, createService, db, purchasePromotion } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();

  const [error, setError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [promoListing, setPromoListing] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Channel form state
  const [channelName, setChannelName] = useState("");
  const [niche, setNiche] = useState(niches[0]);
  const [language, setLanguage] = useState(languages[0]);
  const [country, setCountry] = useState(countries[0]);
  const [subscribers, setSubscribers] = useState("");
  const [monthlyRevenue, setMonthlyRevenue] = useState("");
  const [monthlyViews, setMonthlyViews] = useState("");
  const [monetized, setMonetized] = useState(true);
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [analyticsNote, setAnalyticsNote] = useState("");

  // Service form state
  const [svcCategory, setSvcCategory] = useState(SERVICE_CATEGORIES[0]);
  const [svcTitle, setSvcTitle] = useState("");
  const [svcExcerpt, setSvcExcerpt] = useState("");
  const [svcDescription, setSvcDescription] = useState("");
  const [svcPrice, setSvcPrice] = useState("");
  const [svcDeliveryDays, setSvcDeliveryDays] = useState("3");

  const priceNumber = Number(price) || 0;
  const feeBreakdown = calculateFee(priceNumber, {
    tiers: db.settings.feeTiers,
    minFee: db.settings.minFee,
  });
  // One account buys and sells: any signed-in user goes straight
  // to the listing steps. KYC is only for withdrawals.
  const isSeller = !!user;

  const myListings = useMemo(() => {
    if (!user) return [];
    return db.listings.filter((l) => l.sellerId === user.id);
  }, [db.listings, user]);

  function scrollToId(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** Card buttons: guests get the sign-in modal; sellers jump to the form; others see the account gate. */
  function handleSellAction(target: "channel" | "service") {
    if (!user) {
      openAuth("signin");
      return;
    }
    router.push(target === "channel" ? "/sell-channel" : "/sell-service");
  }

  async function handleScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Stage C: real upload to Supabase Storage (channel-art)
    // when configured; null result = demo mode, keep the
    // original placeholder note exactly as before.
    const result = user ? await uploadChannelArt(user.id, file) : null;
    if (result?.ok && result.publicUrl) {
      setAnalyticsNote(`Analytics screenshot uploaded: ${result.publicUrl}`);
    } else if (result && !result.ok) {
      toast(result.error || "Screenshot upload failed", "error");
    } else {
      setAnalyticsNote(`Analytics screenshot uploaded: ${file.name}`);
    }
  }

  function handlePromotion(type: PromotionType) {
    const info = PROMOTION_CATALOG[type];
    if (!user) {
      openAuth("signin");
      return;
    }
    if (!promoListing) {
      toast("Choose one of your listings first, then pick a promotion", "error");
      return;
    }
    const result = purchasePromotion(promoListing, type);
    if (result.ok) {
      toast(`${info.label} activated for your listing`, "success");
    } else {
      toast(result.error ?? "Could not activate this promotion.", "error");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const subs = Number(subscribers);
    const revenue = Number(monthlyRevenue);
    const views = Number(monthlyViews);
    if (channelName.trim().length < 2) return setError("Please enter your channel name.");
    if (!Number.isFinite(subs) || subs <= 0) return setError("Please enter a valid subscriber count.");
    if (!Number.isFinite(revenue) || revenue < 0)
      return setError("Please enter a valid monthly revenue (use 0 if the channel earns nothing yet).");
    if (!Number.isFinite(views) || views < 0) return setError("Please enter a valid monthly views figure.");
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) return setError("Please enter an asking price above $0.");
    if (description.trim().length < 20)
      return setError("Please write a short description of at least 20 characters so buyers understand the channel.");

    const created = createListing({
      channelName: channelName.trim(),
      niche,
      language,
      country,
      subscribers: Math.round(subs),
      monthlyRevenue: revenue,
      monthlyViews: Math.round(views),
      monetized,
      price: priceNumber,
      description: description.trim(),
      analyticsNote: analyticsNote || "No analytics screenshot uploaded yet.",
    });
    if (!created) return setError("You have reached the limit of 10 channel listings. Remove one from My Listings before adding another.");
    toast("Listing submitted for review", "success");
    router.push("/my-listings");
  }

  function handleServiceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const svcPriceNumber = Number(svcPrice);
    const delivery = Number(svcDeliveryDays);
    if (svcTitle.trim().length < 5) return setServiceError("Please give your service a title of at least 5 characters.");
    if (svcExcerpt.trim().length < 10)
      return setServiceError("Please write a short summary of at least 10 characters — it is what buyers see first.");
    if (svcDescription.trim().length < 20)
      return setServiceError("Please describe your service in at least 20 characters so buyers know exactly what they get.");
    if (!Number.isFinite(svcPriceNumber) || svcPriceNumber <= 0)
      return setServiceError("Please enter a price above $0.");
    if (!Number.isFinite(delivery) || delivery < 1 || delivery > 90)
      return setServiceError("Please enter a delivery time between 1 and 90 days.");

    createService({
      category: svcCategory,
      title: svcTitle.trim(),
      excerpt: svcExcerpt.trim(),
      description: svcDescription.trim(),
      price: svcPriceNumber,
      deliveryDays: Math.round(delivery),
    });
    toast("Service submitted for review", "success");
    router.push("/services");
  }

  return (
    <div className="pb-8">
      {/* ---------- Header + choice cards ---------- */}
      <section className="bg-[image:linear-gradient(180deg,#d7e6fb_0,transparent_645px)] px-5 pb-9 pt-6 dark:bg-[image:linear-gradient(180deg,rgb(20,40,78)_0,transparent_645px)] lg:pb-24 lg:pt-6">
        <div className="mx-auto max-w-site">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Start selling" }]} />

          <h1 className="mb-2 mt-2 text-2xl font-bold leading-8 text-app-text lg:mx-auto lg:mt-[52px] lg:max-w-[1045px] lg:text-center lg:text-[42.38px] lg:leading-[42.38px]">
            Sell Your YouTube Channel on ChaneelSwap
          </h1>
          <p className="text-base text-app-text lg:text-center lg:text-[21.189px] lg:leading-[28.252px]">
            Choose what you want to sell
          </p>
          <p className="mx-auto mt-5 hidden max-w-[620px] text-center text-sm leading-6 text-app-text lg:block">
            Selling a YouTube channel on ChaneelSwap takes three steps: list your channel, verify your analytics with
            our team, and complete an escrow-protected deal. Every seller is identity-verified before a listing goes
            live, the ownership transfer is supervised from start to finish, and the buyer pays into escrow first —
            so your payment is already secured before the channel changes hands, and you never pay a selling fee.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:mx-auto lg:mt-14 lg:max-w-[1045px] lg:gap-[55px]">
            <section className="card flex flex-col rounded-[15px] p-6 lg:p-[33px]">
              <div className="flex items-center gap-3">
                <MonitorPlayIcon className="h-[30px] w-[30px] shrink-0 text-app-text lg:hidden" />
                <h2 className="text-lg font-semibold leading-7 text-app-text lg:text-[21.189px] lg:leading-[28.252px]">
                  Sell a YouTube Channel
                </h2>
              </div>
              <p className="mt-3 flex-1 text-sm leading-[21px] text-app-text">
                Turn your monetized channel into cash without the risk. List it in front of identity-checked
                buyers, get a free valuation, and keep every payment protected in escrow until the transfer is done.
              </p>
              <button
                type="button"
                onClick={() => handleSellAction("channel")}
                className="btn-primary mt-6 h-10 w-full !rounded-[9px] !py-0 !text-sm lg:mt-8 lg:h-[35px] lg:!rounded-[10.6px] lg:!text-[12.36px]"
              >
                Sell Channel
              </button>
            </section>

            <section className="card flex flex-col rounded-[15px] p-6 lg:p-[33px]">
              <div className="flex items-center gap-3">
                <BriefcaseIcon className="h-[30px] w-[30px] shrink-0 text-app-text lg:hidden" />
                <h2 className="text-lg font-semibold leading-7 text-app-text lg:text-[21.189px] lg:leading-[28.252px]">
                  Sell a YouTube Service
                </h2>
              </div>
              <p className="mt-3 flex-1 text-sm leading-[21px] text-app-text">
                Put your YouTube skills to work for creators who need them. Offer channel management, SEO,
                content strategy, thumbnail design or growth consulting — and get matched with paying clients
                through escrow-protected orders.
              </p>
              <button
                type="button"
                onClick={() => handleSellAction("service")}
                className="btn-primary mt-6 h-10 w-full !rounded-[9px] !py-0 !text-sm lg:mt-8 lg:h-[35px] lg:!rounded-[10.6px] lg:!text-[12.36px]"
              >
                Sell Service
              </button>
            </section>
          </div>
        </div>
      </section>

      {/* ---------- How It Works ---------- */}
      <section className="px-5 pb-10 pt-9 lg:bg-[image:linear-gradient(180deg,#d7e6fb_0%,#eef4fc_100%)] lg:py-20 dark:lg:bg-[image:linear-gradient(180deg,rgb(18,42,82)_0%,rgb(13,31,63)_100%)]">
        <div className="mx-auto max-w-site">
          <h2 className="mb-4 text-2xl font-semibold leading-8 text-app-text lg:mb-14 lg:text-center lg:text-[42.38px] lg:leading-[42.38px]">
            <span className="lg:hidden">How It Works</span>
            <span className="hidden lg:inline">How the Selling Process Works</span>
          </h2>

          <div className="rounded-[15px] bg-[#135DFB] px-4 py-4 text-white lg:mx-auto lg:max-w-[530px] lg:px-6 lg:py-6 lg:text-center">
            <p className="text-xl font-semibold leading-7">For Sellers</p>
            <p className="mt-1 text-sm leading-5 text-white">
              3 steps to sell your YouTube channel or service safely with escrow protection
            </p>
          </div>

          <div className="relative mt-5 lg:mx-auto lg:mt-12 lg:max-w-[570px]">
            <span aria-hidden className="absolute bottom-6 left-[7px] top-6 w-[2px] bg-[#2952FF]" />
            <div className="space-y-5 lg:space-y-6">
              {SELLER_STEPS.map((step, i) => (
                <div key={i} className="relative flex items-center gap-3">
                  <span aria-hidden className="relative z-10 flex w-4 shrink-0 justify-center">
                    <span className="h-4 w-4 rounded-full bg-[#2952FF]" />
                  </span>
                  <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[19px] border border-app-border bg-app-secondaryBg text-app-accentText lg:rounded-2xl">
                    {step.icon}
                  </span>
                  <p className="text-sm leading-5 text-app-text lg:text-[15px] lg:leading-relaxed">
                    <strong className="font-bold">{step.lead}</strong>
                    {step.rest}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Seller FAQ ---------- */}
      <section className="mx-auto max-w-site px-4 pt-6 lg:px-6 lg:py-20">
        <h2 className="my-3 whitespace-nowrap text-[20px] font-semibold leading-[25px] text-app-text lg:mb-8 lg:mt-0 lg:text-center lg:text-[42.38px] lg:leading-[31.78px]">
          <span className="lg:hidden">Questions About Selling?</span>
          <span className="hidden lg:inline">Questions About Selling on ChaneelSwap?</span>
        </h2>
        <p className="mb-5 max-w-3xl text-[13px] font-semibold leading-[19px] text-app-muted lg:mx-auto lg:mb-6 lg:text-center lg:text-[17.6575px] lg:font-normal lg:leading-[24.72px]">
          Everything you need to know about selling your YouTube channel or services — answered by our team
        </p>
        <div className="space-y-3 lg:mx-auto lg:max-w-[791px] lg:space-y-[10px]">
          {SELLER_FAQS.map((f, i) => {
            const open = openFaq === i;
            return (
              <div key={f.q} className="overflow-hidden rounded-xl border-2 border-app-border bg-app-surface lg:rounded-[20px]">
                <button
                  className="flex min-h-[72px] w-full items-center justify-between gap-4 px-[18px] py-3 text-left lg:min-h-0 lg:p-[21.189px]"
                  onClick={() => setOpenFaq(open ? null : i)}
                  aria-expanded={open}
                >
                  <span className="text-[18px] font-semibold leading-[28px] text-app-text lg:text-[17.6575px] lg:leading-[24.72px]">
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
      </section>

      {/* ---------- Listing forms (signed-in only, like the reference) ---------- */}
      {user && (
      <div className="mx-auto max-w-site px-4 sm:px-6">

      {/* ---------- Price by subscribers ---------- */}
      <section className="mt-14">
        <h2 className="text-[22px] font-bold tracking-tight text-app-text md:text-2xl">What Channels Sell For</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-app-muted">
          Typical price ranges by subscriber count, before niche, geography and growth adjustments. Monetized channels
          with real revenue are priced mainly on income (24–36× monthly revenue) — run your exact numbers in the{" "}
          <Link href="/tools/channel-price-calculator" className="link font-semibold">price calculator</Link>.
        </p>
        <div className="card mt-5 overflow-x-auto">
          <table className="compare-table w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr>
                <th className="px-4 py-3 font-bold text-app-text">Subscribers</th>
                <th className="px-4 py-3 font-bold text-app-text">Non-monetized range</th>
                <th className="px-4 py-3 font-bold text-app-text">Monetized range</th>
              </tr>
            </thead>
            <tbody>
              {SUB_TABLE.map((r) => (
                <tr key={r.subs} className="border-t border-app-border">
                  <td className="px-4 py-3 font-semibold text-app-text">{r.subs}</td>
                  <td className="px-4 py-3 text-app-muted">{r.nonMon}</td>
                  <td className="px-4 py-3 text-app-muted">{r.mon}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- Promotion tools ---------- */}
      <section className="mt-14">
        <h2 className="text-[22px] font-bold tracking-tight text-app-text md:text-2xl">Sell for More: Promotion Tools</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-app-muted">
          Optional boosts that put your listing in front of more buyers. Paid promotions rank first, then performance
          score, then recency.
        </p>
        {user && myListings.length > 0 && (
          <div className="panel mt-5 flex flex-wrap items-center gap-3 !p-4">
            <label className="label !mb-0" htmlFor="promo-listing">Promote listing:</label>
            <ThemedSelect id="promo-listing" className="input !w-auto !py-2" value={promoListing} onChange={(e) => setPromoListing(e.target.value)}>
              <option value="">Choose a listing…</option>
              {myListings.map((l) => (
                <option key={l.id} value={l.id}>{l.channelName} — {formatUsd(l.price)}</option>
              ))}
            </ThemedSelect>
            <span className="text-sm text-app-muted">Balance: <strong className="text-app-text">{formatUsd(user.balance)}</strong></span>
            <Link href="/profile/balance" className="btn-outline !px-3 !py-1.5 !text-xs">Top up</Link>
          </div>
        )}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROMOTION_TYPES.map((type) => {
            const info = PROMOTION_CATALOG[type];
            return (
              <div key={type} className="panel flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-app-text">{info.label}</h3>
                  <span className="badge badge-recommended">{PROMO_BADGES[type]}</span>
                </div>
                <div className="mt-1 text-xl font-extrabold text-app-accentText">
                  {formatUsd(info.price)}{info.days > 0 ? ` / ${info.days} days` : " · one-time"}
                </div>
                <p className="mt-1.5 flex-1 text-sm leading-6 text-app-muted">{info.blurb}</p>
                <button type="button" onClick={() => handlePromotion(type)} className="btn-secondary mt-4">
                  {user ? `Activate ${info.label}` : "Sign in to promote"}
                </button>
              </div>
            );
          })}
          <div className="panel flex flex-col !border-app-accent">
            <h3 className="font-bold text-app-text">Verified Badge via Due Diligence</h3>
            <div className="mt-1 text-xl font-extrabold text-app-accentText">Free for monetized $500+</div>
            <p className="mt-1.5 flex-1 text-sm leading-6 text-app-muted">
              A nine-section report that earns your listing the Verified badge. Buyers
              filter for verified listings — it is the highest-value promotion on this page.
            </p>
            <Link href="/due-diligence" className="btn-primary mt-4">Request due diligence</Link>
          </div>
        </div>
      </section>
      </div>
      )}
    </div>
  );
}
