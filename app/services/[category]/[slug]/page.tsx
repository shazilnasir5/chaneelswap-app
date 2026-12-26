"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ChannelArt from "@/components/ChannelArt";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import { calculateFee, formatUsd, siteConfig } from "@/lib/config";
import {
  Breadcrumb,
  HeartButton,
  Stars,
  fmtDate,
  sellerBadges,
  sellerHref,
  sellerRating,
  slugify,
} from "../../../buy/ui";
import { getServiceList } from "../../data";
import { ServiceCard } from "../../card";

function timeAgo(iso?: string): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return mins <= 1 ? "just now" : `${mins} minutes ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "1 day ago" : `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
}

const SERVICE_FAQS = [
  {
    q: "How does escrow protect my service order?",
    a: "You pay into ChaneelSwap escrow when you order, and the seller cannot touch that money while they work. It is released only after you confirm the delivery matches what was promised in the listing and your deal chat.",
  },
  {
    q: "What happens if the seller delivers late?",
    a: "Message the seller in the deal chat first — everything there is on record. If the agreed delivery time passes without delivery, our agent reviews the thread and can refund your payment from escrow.",
  },
  {
    q: "When does the delivery period start?",
    a: "The clock starts once your order is placed and you have shared your requirements in the deal chat. The delivery time on this page is the seller's estimate for completing the work from that point.",
  },
  {
    q: "What does the price I pay include?",
    a: "The service price plus the escrow fee, which the buyer pays on top — the exact fee and total are shown before you confirm your order. The seller receives the full service price.",
  },
  {
    q: "What if I am not happy with the delivery?",
    a: `Do not confirm delivery. Explain the problem in the deal chat and ask for revisions within the agreed scope; if it cannot be resolved, our agent decides based on the thread. Orders auto-complete after ${siteConfig.serviceAutoCompleteDays} days without a dispute, so check deliveries promptly.`,
  },
];

export default function ServiceDetailPage({ params }: { params: { category: string; slug: string } }) {
  const store = useStore();
  const { db, user, userById, orderService, sendMessage } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [requirements, setRequirements] = useState("");
  const [buyOpen, setBuyOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const services = useMemo(() => getServiceList(db), [db]);
  const service =
    services.find((s) => s.slug === params.slug && s.categorySlug === params.category) ??
    services.find((s) => s.slug === params.slug);

  const related = useMemo(() => {
    if (!service) return [];
    const same = services.filter((s) => s.id !== service.id && s.category === service.category);
    const rest = services.filter((s) => s.id !== service.id && s.category !== service.category);
    return [...same, ...rest].slice(0, 8);
  }, [services, service]);

  const otherFromSeller = useMemo(() => {
    if (!service) return [];
    return services.filter((s) => s.id !== service.id && s.sellerId === service.sellerId).slice(0, 2);
  }, [services, service]);

  if (!service) {
    return (
      <div className="mx-auto max-w-site px-4 py-16 sm:px-6">
        <div className="card mx-auto max-w-lg p-10 text-center">
          <h1 className="text-2xl font-bold text-app-text">Service not found</h1>
          <p className="mt-2 text-sm text-app-muted">This service may have been removed or the link is incorrect.</p>
          <Link href="/services" className="btn-primary mt-5">Browse services</Link>
        </div>
      </div>
    );
  }

  const seller = userById(service.sellerId);
  const rating = sellerRating(db, seller);
  const badges = sellerBadges(seller);
  const isOwn = user !== null && user.id === service.sellerId;
  const posted = fmtDate(service.createdAt);
  const activeAgo = seller?.online ? "Online now" : timeAgo(seller?.lastActive);

  const fee = calculateFee(service.price, {
    tiers: db.settings.feeTiers,
    minFee: db.settings.minFee,
  });

  function openServiceDeal(): string | null {
    if (!user) return null;
    const existing = db.deals.find(
      (d) => d.serviceId === service!.id && d.buyerId === user.id && !["completed", "cancelled", "refunded"].includes(d.status)
    );
    if (existing) return existing.id;
    const deal = orderService(service!.id);
    if (!deal) return null;
    if (requirements.trim()) sendMessage(deal.id, requirements.trim());
    return deal.id;
  }

  /** Buy opens the order modal (summary + requirements); confirming runs the existing order flow. */
  function handleBuy() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (isOwn) {
      toast("This is your own service", "info");
      return;
    }
    setBuyOpen(true);
  }

  function handleOrder() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (isOwn) {
      toast("This is your own service", "info");
      return;
    }
    const dealId = openServiceDeal();
    if (!dealId) {
      toast("Could not place this order. Please try again in a moment.", "error");
      return;
    }
    setBuyOpen(false);
    toast("Service order placed — payment is held in escrow until you confirm delivery", "success");
    router.push(`/deals/${dealId}`);
  }

  function handleTextSeller() {
    if (!user) {
      toast("User not logged in", "error");
      openAuth("signin");
      return;
    }
    if (isOwn) {
      toast("This is your own service", "info");
      return;
    }
    const dealId = openServiceDeal();
    if (dealId) {
      toast("Deal chat opened — message the seller before paying", "info");
      router.push(`/deals/${dealId}`);
    } else {
      toast("Could not open the deal chat. Please try again.", "error");
    }
  }

  const starsRow = (
    <div className="flex items-center gap-1.5 text-sm">
      <Stars value={service.rating} />
      <span className="font-semibold text-app-text">{service.rating > 0 ? service.rating.toFixed(1) : "New"}</span>
      <span className="text-app-muted">({service.reviewCount})</span>
    </div>
  );

  const descriptionBlock = (
    <>
      <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-app-text/90">
        {service.description || service.excerpt}
      </p>
      <p className="mt-3 text-sm text-app-muted">
        {service.deals} order{service.deals === 1 ? "" : "s"} completed · {service.deliveryDays}-day delivery
      </p>
    </>
  );

  return (
    <div className="mx-auto max-w-site px-5 py-5 lg:px-6 lg:py-6">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Services", href: "/services" },
          { label: service.category, href: `/services/${slugify(service.category)}` },
          { label: service.title },
        ]}
      />

      {/* ---------- Mobile ---------- */}
      <div className="lg:hidden">
        <p className="mt-4 text-sm text-app-muted">Posted {posted}</p>
        <h1 className="mt-2 text-[20px] font-semibold leading-[25px] text-app-text">{service.title}</h1>

        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {seller ? (
                <Link href={sellerHref(seller)} className="font-semibold text-app-text hover:text-app-accentText">
                  {seller.name}
                </Link>
              ) : (
                <span className="font-semibold text-app-text">ChaneelSwap seller</span>
              )}
              {seller?.kycStatus === "approved" && <VerifiedSeal className="h-4 w-4" label="Verified seller" />}
              {activeAgo && (
                <span className="inline-flex items-center gap-1.5 text-sm text-app-muted">
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${seller?.online ? "bg-app-live" : "bg-app-muted"}`} />
                  {activeAgo}
                </span>
              )}
            </div>
            <div className="mt-1.5">{starsRow}</div>
          </div>
          <div className="shrink-0">
            <p className="text-sm text-app-muted">Category</p>
            <p className="font-semibold text-app-text">{service.category}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[151px_151px] gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="aspect-video overflow-hidden rounded-xl">
              <ChannelArt seed={service.artworkSeed || service.id} title={service.title} className="h-full w-full" />
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button type="button" onClick={handleBuy} className="btn-primary h-10 w-[151px] !rounded-[10px] !py-0">
            Buy {formatUsd(service.price)}
          </button>
          <button
            type="button"
            onClick={handleTextSeller}
            className="h-10 w-[151px] rounded-[10px] bg-[#e7eefe] text-sm font-semibold text-[#135DFB] transition hover:brightness-105 dark:bg-[rgb(25,43,85)] dark:text-[#6FA2FF]"
          >
            Text Seller
          </button>
          <HeartButton id={service.id} kind="service" className="h-10 w-10 shrink-0" />
        </div>

        <h2 className="mt-7 text-2xl font-semibold leading-8 text-app-text">Description</h2>
        {descriptionBlock}
      </div>

      {/* ---------- Desktop: two panels ---------- */}
      <div className="mt-6 hidden gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="rounded-[20px] border border-app-border bg-app-surface p-8 shadow-[var(--shadow)]">
          <div className="flex gap-8">
            <div className="w-[320px] shrink-0">
              <div className="aspect-video overflow-hidden rounded-xl">
                <ChannelArt seed={service.artworkSeed || service.id} title={service.title} className="h-full w-full" />
              </div>
              <div className="mt-3 aspect-video w-[128px] overflow-hidden rounded-lg">
                <ChannelArt seed={service.artworkSeed || service.id} title={service.title} className="h-full w-full" />
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-sm text-app-muted">Posted {posted}</p>
              <h1 className="mt-1.5 text-[21.189px] font-semibold leading-[28.252px] text-app-text">{service.title}</h1>
              <p className="mt-2 text-sm text-app-muted">
                Category: <span className="font-semibold text-app-text">{service.category}</span>
              </p>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBuy}
                  className="btn-primary h-[35px] w-[111px] !rounded-[10.6px] !py-0 !text-[12.36px]"
                >
                  Buy {formatUsd(service.price)}
                </button>
                <HeartButton id={service.id} kind="service" className="h-[35px] w-[35px]" />
              </div>
            </div>
          </div>

          <h2 className="mt-10 text-[21.189px] font-semibold leading-[28.252px] text-app-text">Description</h2>
          {descriptionBlock}
        </section>

        <aside>
          <section className="rounded-[20px] border border-app-border bg-app-surface p-7 shadow-[var(--shadow)]">
            {seller ? (
              <>
                <div className="flex items-center gap-4">
                  <span className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full">
                    <ChannelArt seed={seller.avatarSeed || seller.id} title={seller.name} className="h-full w-full" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link href={sellerHref(seller)} className="text-[21.189px] font-medium leading-[28.252px] text-app-text hover:text-app-accentText">
                        {seller.name}
                      </Link>
                      {seller.kycStatus === "approved" && <VerifiedSeal className="h-5 w-5" label="Verified seller" />}
                      {activeAgo && (
                        <span className="inline-flex items-center gap-1.5 text-sm text-app-muted">
                          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${seller.online ? "bg-app-live" : "bg-app-muted"}`} />
                          {activeAgo}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm">
                      <Stars value={rating.score} />
                      <span className="font-semibold text-app-text">{rating.score > 0 ? rating.score.toFixed(1) : "New"}</span>
                      <span className="text-app-muted">({rating.count})</span>
                    </div>
                  </div>
                </div>
                {(badges.length > 0 || seller.dealsClosed > 0) && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {badges.map((b) => (
                      <span key={b.label} className="rounded-lg bg-app-secondaryBg px-2.5 py-1.5 text-xs font-medium text-app-accentText">
                        {b.label}
                      </span>
                    ))}
                    {seller.dealsClosed > 0 && (
                      <span className="rounded-lg bg-app-secondaryBg px-2.5 py-1.5 text-xs font-medium text-app-accentText">
                        {seller.dealsClosed} deals closed
                      </span>
                    )}
                    <span className="rounded-lg bg-app-secondaryBg px-2.5 py-1.5 text-xs font-medium text-app-accentText">
                      Since {new Date(seller.memberSince).getFullYear()}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleTextSeller}
                  className="mt-5 h-10 w-full rounded-[10px] border border-app-border text-sm font-semibold text-app-text transition hover:border-app-accent hover:text-app-accentText"
                >
                  Text Seller
                </button>
              </>
            ) : (
              <p className="text-sm text-app-muted">Seller details unavailable.</p>
            )}
          </section>

          {otherFromSeller.length > 0 && (
            <section className="mt-8">
              <h2 className="text-[21.189px] font-semibold leading-[28.252px] text-app-text">Other services from this Seller</h2>
              <div className="mt-4 grid grid-cols-2 gap-4">
                {otherFromSeller.map((s) => (
                  <ServiceCard key={s.id} service={s} />
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>

      {/* ---------- Related + FAQ ---------- */}
      {related.length > 0 && (
        <section className="mt-10 lg:mt-14">
          <h2 className="text-2xl font-semibold leading-8 text-app-text lg:text-[26.49px] lg:leading-[33px]">Related Products</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 lg:mt-6 lg:grid-cols-4">
            {related.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-12 lg:mt-16">
        <h2 className="text-2xl font-semibold leading-8 text-app-text lg:text-[21.189px] lg:leading-[28.252px]">
          Frequently Asked Questions
        </h2>
        <div className="mt-4 space-y-3 lg:mt-6">
          {SERVICE_FAQS.map((f, i) => {
            const open = openFaq === i;
            return (
              <div key={f.q} className="overflow-hidden rounded-xl border-2 border-app-border bg-app-surface lg:rounded-[20px]">
                <button
                  type="button"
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
                {open && <p className="px-[18px] pb-4 text-sm leading-relaxed text-app-muted lg:px-[21.189px] lg:pb-[21.189px]">{f.a}</p>}
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Buy modal: order summary + requirements, then existing order flow ---------- */}
      {buyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Confirm your order">
          <div className="w-full max-w-md rounded-2xl border border-app-border bg-app-surface p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold text-app-text">Order this service</h2>
              <button type="button" onClick={() => setBuyOpen(false)} aria-label="Close" className="text-app-muted hover:text-app-text">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <p className="mt-1 text-sm font-medium text-app-text">{service.title}</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-app-muted">Service price</dt><dd className="font-semibold text-app-text">{formatUsd(service.price)}</dd></div>
              <div className="flex justify-between"><dt className="text-app-muted">Escrow fee ({fee.rate}%, paid by you)</dt><dd className="font-semibold text-app-text">{formatUsd(fee.fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-app-muted">You pay into escrow</dt><dd className="font-semibold text-app-text">{formatUsd(fee.buyerTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-app-muted">Delivery time</dt><dd className="font-semibold text-app-text">{service.deliveryDays} day{service.deliveryDays === 1 ? "" : "s"}</dd></div>
            </dl>
            <label className="label mt-5" htmlFor="svc-req">Your requirements (sent as your first deal-chat message)</label>
            <textarea
              id="svc-req"
              className="input min-h-[96px]"
              placeholder="Tell the seller what you need…"
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
            />
            <p className="mt-3 text-xs leading-5 text-app-muted">
              Payment is held in escrow and released only after you confirm delivery.{" "}
              <Link href="/fees" className="link font-semibold">See how fees work</Link>
            </p>
            <button type="button" onClick={handleOrder} className="btn-primary mt-5 h-11 w-full !rounded-[10px] !py-0">
              Confirm order · {formatUsd(fee.buyerTotal)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
