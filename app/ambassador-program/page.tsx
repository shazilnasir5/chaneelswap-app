"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import { formatUsd } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

const TIERS = [
  { name: "Standard", percent: 5, requirement: "0+ referred deals" },
  { name: "Silver", percent: 7, requirement: "5+ referred deals" },
  { name: "Gold", percent: 10, requirement: "15+ referred deals" },
  { name: "Platinum", percent: 12, requirement: "40+ referred deals" },
];

export default function AmbassadorProgramPage() {
  const { user } = useStore();
  const { openAuth } = useAuth();
  const toast = useToast();
  const [referrals, setReferrals] = useState(10);
  const [avgDeal, setAvgDeal] = useState(800);

  const earnings = useMemo(() => {
    const volume = referrals * avgDeal;
    return TIERS.map((t) => ({ ...t, monthly: (volume * t.percent) / 100 }));
  }, [referrals, avgDeal]);

  function handleJoin() {
    if (!user) {
      openAuth("signup");
      return;
    }
    toast("Welcome to the Ambassador Program — your referral link is ready in your account", "success");
  }

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Ambassador Program" }]} />

      {/* Hero */}
      <section className="mt-6 overflow-hidden rounded-3xl bg-brand-gradient px-6 py-12 text-center text-white sm:px-10 sm:text-left">
        <span className="badge bg-white/20 text-white">Ambassador Program</span>
        <h1 className="mx-auto mt-4 max-w-2xl text-[28px] font-extrabold leading-tight tracking-tight sm:mx-0 sm:text-4xl">
          Earn commission by bringing creators to ChaneelSwap
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-7 text-white/85 sm:mx-0">
          Refer buyers and sellers with your personal link and earn 5–12% of the escrow fees on every completed
          deal they make. The more successful referrals you bring, the higher your tier.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
          <button type="button" onClick={handleJoin} className="rounded-[10px] bg-white px-6 py-3 text-sm font-bold text-[#2952FF] transition hover:brightness-95">
            {user ? "Get my referral link" : "Join the program"}
          </button>
          <a href="#calculator" className="rounded-[10px] border border-white/50 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">
            Earnings calculator
          </a>
        </div>
      </section>

      {/* How it works */}
      <h2 className="mt-14 text-center text-[26px] font-bold tracking-tight text-app-text">How It Works</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Get your link", d: "Join the program and receive a personal referral link tied to your account. Share it with creators, communities and your audience." },
          { t: "They deal safely", d: "People who sign up through your link buy and sell channels and services through escrow, exactly like any other member." },
          { t: "You earn on completion", d: "When a referred deal completes, your commission is credited to your balance automatically. Withdraw after identity verification." },
        ].map((s, i) => (
          <div key={i} className="panel">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-app-secondaryBg text-base font-extrabold text-app-accentText">{i + 1}</div>
            <h3 className="mt-3 font-bold text-app-text">{s.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.d}</p>
          </div>
        ))}
      </div>

      {/* Commission tiers */}
      <h2 className="mt-14 text-center text-[26px] font-bold tracking-tight text-app-text">Commission Tiers</h2>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {TIERS.map((t, i) => (
          <div key={t.name} className={`panel text-center ${i === TIERS.length - 1 ? "!border-app-accent" : ""}`}>
            <div className="stat-label">{t.name}</div>
            <div className="mt-1 text-4xl font-extrabold text-app-accentText">{t.percent}%</div>
            <p className="mt-1.5 text-sm text-app-muted">{t.requirement}</p>
            <p className="mt-1 text-xs text-app-muted">of escrow fees on referred deals</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-app-muted">Tiers are reviewed automatically as your referred deals complete — no applications or waiting periods.</p>

      {/* Benefits */}
      <h2 className="mt-14 text-center text-[26px] font-bold tracking-tight text-app-text">Ambassador Benefits</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { t: "Lifetime attribution", d: "Members you refer stay attributed to you, so their future completed deals keep earning you commission." },
          { t: "Real-time tracking", d: "See clicks, signups and completed deals from your link in your account dashboard." },
          { t: "Fast payouts", d: "Commissions credit on deal completion and withdraw through the standard verified payout route." },
          { t: "Ready-made materials", d: "Banners, short copy and guide links you can share without writing anything from scratch." },
          { t: "Tier upgrades", d: "Silver, Gold and Platinum raise your rate automatically as your referrals complete more deals." },
          { t: "Ambassador support", d: "A direct contact for questions about tracking, tiers and payouts." },
        ].map((b) => (
          <div key={b.t} className="panel">
            <h3 className="font-bold text-app-text">{b.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{b.d}</p>
          </div>
        ))}
      </div>

      {/* Earnings calculator */}
      <section id="calculator" className="panel mt-14 scroll-mt-24">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Earnings Calculator</h2>
        <p className="mt-1.5 text-sm text-app-muted">
          Commission is a share of the escrow fee on referred deals. For simplicity this estimate applies your tier
          percentage to referred deal volume.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-5">
            <div>
              <label className="label" htmlFor="amb-ref">Referred deals per month: {referrals}</label>
              <input id="amb-ref" type="range" min="1" max="100" value={referrals} onChange={(e) => setReferrals(Number(e.target.value))} className="w-full accent-[#2952FF]" />
            </div>
            <div>
              <label className="label" htmlFor="amb-avg">Average deal size (USD)</label>
              <input id="amb-avg" className="input" type="number" min="0" value={avgDeal} onChange={(e) => setAvgDeal(Math.max(0, Number(e.target.value) || 0))} />
              <input type="range" min="50" max="10000" step="50" value={Math.min(10000, Math.max(50, avgDeal))} onChange={(e) => setAvgDeal(Number(e.target.value))} className="mt-3 w-full accent-[#2952FF]" aria-label="Average deal size slider" />
            </div>
            <p className="text-sm text-app-muted">Monthly referred volume: <strong className="text-app-text">{formatUsd(referrals * avgDeal)}</strong></p>
          </div>
          <div className="space-y-3">
            {earnings.map((e) => (
              <div key={e.name} className="flex items-center justify-between rounded-xl bg-app-surface2 px-4 py-3">
                <div>
                  <div className="font-bold text-app-text">{e.name} · {e.percent}%</div>
                  <div className="text-xs text-app-muted">{e.requirement}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold text-app-accentText">{formatUsd(Math.round(e.monthly))}/mo</div>
                  <div className="text-xs text-app-muted">{formatUsd(Math.round(e.monthly * 12))}/year</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <button type="button" onClick={handleJoin} className="btn-primary mt-6 !px-7 !py-3">
          {user ? "Get my referral link" : "Join the Ambassador Program"}
        </button>
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion items={[
              { q: "Who can become an ambassador?", a: "Any member with a ChaneelSwap account. Creators, community owners and anyone who knows people buying or selling channels can join — there is no follower minimum." },
              { q: "How is commission calculated?", a: "You earn your tier percentage (5–12%) of the escrow fees generated by deals your referrals complete. It is credited automatically when each deal completes and settles." },
              { q: "How do I move up tiers?", a: "Tiers count your completed referred deals: Silver at 5, Gold at 15 and Platinum at 40. Upgrades apply automatically to future commissions." },
              { q: "Can I refer myself?", a: "No — self-referrals and fake accounts are excluded and can remove you from the program. The program rewards bringing real new members who complete real deals." },
              { q: "How and when do I get paid?", a: "Commissions land in your ChaneelSwap balance on deal completion. Withdrawals follow the standard route: identity verification completed, then processing within about 48 hours." },
            ]}
          />
        </div>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/sell" className="btn-secondary">Sell a channel</Link>
        <Link href="/join-network" className="btn-outline">Join the MCN</Link>
      </div>
    </div>
  );
}
