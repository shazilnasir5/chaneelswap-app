"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import { formatUsd, siteConfig } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb, fmtDate } from "../buy/ui";
import ThemedSelect from "../../components/ThemedSelect";

const REPORT_SECTIONS = [
  { title: "1. Ownership & Brand Account", finding: "Channel sits on a Brand Account with a single primary owner. No unexpected managers found.", status: "Pass" },
  { title: "2. Monetization & AdSense history", finding: "Partner Program active for 26 months. No invalid-traffic warnings in the last 12 months.", status: "Pass" },
  { title: "3. Strikes & policy record", finding: "Zero active strikes. One expired copyright claim from 2023, fully resolved.", status: "Pass" },
  { title: "4. Analytics authenticity", finding: "Views, watch time and subscriber growth are consistent with organic patterns; no bot-like spikes detected.", status: "Pass" },
  { title: "5. Audience geography", finding: "Top watch-time countries match the listing's claimed RPM range.", status: "Pass" },
  { title: "6. Revenue consistency", finding: "Monthly revenue varies within a normal seasonal band; one dip month explained by fewer uploads.", status: "Review" },
  { title: "7. Content originality", finding: "Spot-checked 15 videos: original footage and commentary throughout. No reused-content flags.", status: "Pass" },
  { title: "8. Engagement quality", finding: "Comments and likes per view sit in the healthy range for this niche and channel size.", status: "Pass" },
  { title: "9. Transfer readiness", finding: "Seller can invite our agent immediately. No pending ownership changes or account locks.", status: "Pass" },
];

export default function DueDiligencePage() {
  const store = useStore();
  const { db, user, requestDueDiligence } = store;
  const { openAuth } = useAuth();
  const toast = useToast();
  const [selected, setSelected] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const myListings = useMemo(() => {
    if (!user) return [];
    return db.listings.filter((l) => l.sellerId === user.id);
  }, [db.listings, user]);

  const myRequests = useMemo(() => {
    if (!user) return [];
    return db.dueDiligenceRequests.filter((r) => r.requesterId === user.id);
  }, [db.dueDiligenceRequests, user]);

  const selectedListing = myListings.find((l) => l.id === selected);
  const isFree = selectedListing
    ? selectedListing.monetized && selectedListing.price >= siteConfig.dueDiligenceFreeMinPrice
    : false;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openAuth("signin");
      return;
    }
    if (!selected) {
      toast("Please choose one of your listings first", "error");
      return;
    }
    const result = requestDueDiligence(selected);
    if (!result.ok) {
      toast(result.error ?? "Could not request the report.", "error");
      return;
    }
    setSubmitted(true);
    toast(
      result.request?.free
        ? "Due diligence requested — free for this listing. Your report will be ready within 24 hours."
        : "Due diligence requested. Your report will be ready within 24 hours.",
      "success"
    );
  }

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Due Diligence Report" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">Due Diligence Report</h1>
      <p className="mx-auto mt-3 max-w-3xl text-center text-[15px] leading-7 text-app-muted">
        Before serious money changes hands, someone should check the channel properly. Our due diligence report
        examines ownership, monetization history, strikes, analytics authenticity and more — then summarises it in
        one document with a clear risk rating. Delivered within 24 hours.
      </p>

      {/* Pricing strip */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="panel">
          <div className="stat-label">Standard price</div>
          <div className="mt-1 text-3xl font-extrabold text-app-text">{formatUsd(siteConfig.dueDiligencePrice)}</div>
          <p className="mt-1.5 text-sm text-app-muted">Per channel report, delivered within 24 hours.</p>
        </div>
        <div className="panel !border-app-accent">
          <div className="stat-label">Free when it matters most</div>
          <div className="mt-1 text-3xl font-extrabold text-app-accentText">$0</div>
          <p className="mt-1.5 text-sm text-app-muted">Monetized listings priced at {formatUsd(siteConfig.dueDiligenceFreeMinPrice)} or more get the report free — and the Verified badge that comes with it.</p>
        </div>
        <div className="panel">
          <div className="stat-label">Turnaround</div>
          <div className="mt-1 text-3xl font-extrabold text-app-text">24 hours</div>
          <p className="mt-1.5 text-sm text-app-muted">Most reports land sooner. You are notified in your account when it is ready.</p>
        </div>
      </div>

      {/* Sample report */}
      <section className="panel mt-10">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-bold tracking-tight text-app-text">Sample Report</h2>
          <span className="badge chip-yellow">Sample data — for illustration</span>
          <span className="badge chip-green ml-auto !px-3 !py-1.5 !text-sm">Overall risk: Low</span>
        </div>
        <p className="mt-2 text-sm leading-6 text-app-muted">
          This is a sample report with invented example findings, shown so you know exactly what you receive. Real
          reports are prepared from the channel&apos;s live analytics and account history.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {REPORT_SECTIONS.map((s) => (
            <div key={s.title} className="rounded-xl bg-app-surface2 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-app-text">{s.title}</h3>
                <span className={`badge ${s.status === "Pass" ? "chip-green" : "chip-yellow"}`}>{s.status}</span>
              </div>
              <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.finding}</p>
            </div>
          ))}
          <div className="rounded-xl border border-app-accent bg-app-secondaryBg px-4 py-3">
            <h3 className="text-sm font-bold text-app-accentText">Analyst summary (sample)</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-text/85">
              Clean ownership, stable monetization and organic-looking analytics. The single revenue dip aligns with
              an upload gap rather than an audience problem. Suitable for purchase at the listed multiple.
            </p>
          </div>
        </div>
      </section>

      {/* Request flow */}
      <section className="panel mt-10">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Request a Report</h2>
        <p className="mt-1.5 text-sm leading-6 text-app-muted">
          Sellers: run due diligence on your own listing to earn the Verified badge. Buyers can
          request a report on any listing from inside its deal chat.
        </p>
        {!user ? (
          <div className="mt-5">
            <p className="text-sm text-app-muted">Sign in to request a report for one of your listings.</p>
            <button type="button" onClick={() => openAuth("signin")} className="btn-primary mt-3">Sign in</button>
          </div>
        ) : submitted ? (
          <div className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-[#16311A] dark:text-[#5FD655]">
            Request received for <strong>{selectedListing?.channelName}</strong>. Our team will prepare the report
            within 24 hours{isFree ? " — free for this listing" : ` (${formatUsd(siteConfig.dueDiligencePrice)} was charged to your balance)`}.
            You will be notified when it is ready.
            <button type="button" className="link mt-2 block font-semibold" onClick={() => { setSubmitted(false); setSelected(""); }}>
              Request another report
            </button>
          </div>
        ) : myListings.length === 0 ? (
          <div className="mt-5">
            <p className="text-sm text-app-muted">You do not have any listings yet. Create one first, then request due diligence from here.</p>
            <Link href="/sell" className="btn-primary mt-3">Create a listing</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="dd-listing">Choose your listing</label>
              <ThemedSelect id="dd-listing" className="input" value={selected} onChange={(e) => setSelected(e.target.value)} required>
                <option value="">Select a listing…</option>
                {myListings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.channelName} — {formatUsd(l.price)}{l.monetized && l.price >= siteConfig.dueDiligenceFreeMinPrice ? " (free report)" : ""}{l.verified ? " — already Verified" : ""}
                  </option>
                ))}
              </ThemedSelect>
              {selectedListing && (
                <p className="mt-2 text-sm text-app-muted">
                  {isFree
                    ? `This listing qualifies for a free report (monetized, ${formatUsd(siteConfig.dueDiligenceFreeMinPrice)}+).`
                    : `Report price: ${formatUsd(siteConfig.dueDiligencePrice)} (your balance: ${formatUsd(user.balance)}). It becomes free if the listing is monetized and priced at ${formatUsd(siteConfig.dueDiligenceFreeMinPrice)} or more.`}
                </p>
              )}
            </div>
            <button type="submit" className="btn-primary !px-7 !py-3">Request report</button>
          </form>
        )}
      </section>

      {user && myRequests.length > 0 && (
        <section className="panel mt-10">
          <h2 className="text-2xl font-bold tracking-tight text-app-text">Your Report Requests</h2>
          <div className="mt-4 space-y-3">
            {myRequests.map((r) => {
              const listing = db.listings.find((l) => l.id === r.listingId);
              return (
                <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-app-surface2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-app-text">{listing?.channelName ?? "Listing"}</div>
                    <div className="text-xs text-app-muted">
                      Requested {fmtDate(r.createdAt)} · {r.free ? "Free" : formatUsd(r.price)}
                      {r.completedAt ? ` · Completed ${fmtDate(r.completedAt)}` : ""}
                    </div>
                    {r.summary && <p className="mt-1 text-sm text-app-muted">{r.summary}</p>}
                  </div>
                  <span className={`badge ${r.status === "completed" ? "chip-green" : r.status === "rejected" ? "chip-red" : "chip-yellow"}`}>
                    {r.status.replace("_", " ")}
                  </span>
                  {r.riskLevel && (
                    <span className={`badge ${r.riskLevel === "low" ? "chip-green" : r.riskLevel === "medium" ? "chip-yellow" : "chip-red"}`}>
                      Risk: {r.riskLevel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Earn the Verified badge", d: "Listings that pass due diligence display a Verified badge, which buyers filter for when choosing a channel." },
          { t: "Buy with evidence", d: "A report turns seller claims into checked facts: real geography, real revenue patterns, real strike history." },
          { t: "Catch problems early", d: "Bought views, reused content and hidden warnings are exactly the things a listing page cannot show you. The report can." },
        ].map((c) => (
          <div key={c.t} className="panel">
            <h3 className="font-bold text-app-text">{c.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{c.d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion items={[
              { q: "What does the report cover?", a: "Nine sections: ownership and Brand Account structure, monetization and AdSense history, strikes and policy record, analytics authenticity, audience geography, revenue consistency, content originality, engagement quality and transfer readiness — plus an overall risk rating and analyst summary." },
              { q: "When is it free?", a: "Monetized listings priced at $500 or more receive the report free. Sellers can request it for their own listings; buyers can request one inside a deal chat." },
              { q: "How long does it take?", a: "Within 24 hours of the request. You are notified in your account as soon as the report is ready." },
              { q: "Does a good report guarantee the channel?", a: "No report can guarantee future performance. What it does is verify that today's claims — revenue, geography, strike history, ownership — are accurate, so your decision rests on facts rather than screenshots." },
              { q: "What happens if the report finds a problem?", a: "The finding is documented with a risk rating. Buyers can renegotiate or walk away before paying; sellers can fix the issue and request a re-check. Nothing is hidden from either side." },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
