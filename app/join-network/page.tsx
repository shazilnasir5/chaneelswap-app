"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb } from "../buy/ui";

export default function JoinNetworkPage() {
  const { user } = useStore();
  const { openAuth } = useAuth();
  const toast = useToast();

  function handleApply() {
    if (!user) {
      openAuth("signin");
      return;
    }
    toast("Application started — our MCN team will review your channel and reply in your account notifications", "success");
  }

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Join MCN" }]} />

      {/* Hero */}
      <section className="mt-6 overflow-hidden rounded-3xl bg-brand-gradient px-6 py-12 text-center text-white sm:px-10 sm:text-left">
        <span className="badge bg-white/20 text-white">ChaneelSwap MCN</span>
        <h1 className="mx-auto mt-4 max-w-2xl text-[28px] font-extrabold leading-tight tracking-tight sm:mx-0 sm:text-4xl">
          Grow your channel with a network behind you
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-7 text-white/85 sm:mx-0">
          Join the ChaneelSwap creator network for hands-on channel support, brand-deal introductions, copyright
          help and a community of creators in your niche — while keeping full ownership of your channel.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
          <button type="button" onClick={handleApply} className="rounded-[10px] bg-white px-6 py-3 text-sm font-bold text-[#2952FF] transition hover:brightness-95">
            Apply to join
          </button>
          <Link href="/tools/youtube-money-calculator" className="rounded-[10px] border border-white/50 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">
            Estimate your earnings
          </Link>
        </div>
      </section>

      {/* How it works */}
      <h2 className="mt-14 text-center text-[26px] font-bold tracking-tight text-app-text">How It Works</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Apply with your channel", d: "Sign in and submit your channel link. We review your content, analytics and policy record — usually within a few business days." },
          { t: "Get a growth plan", d: "Accepted creators receive a channel audit and a practical plan: content direction, upload rhythm, thumbnail and title guidance for your niche." },
          { t: "Grow with support", d: "Ongoing analytics reviews, brand-deal introductions and copyright assistance, with a named contact who knows your channel." },
        ].map((s, i) => (
          <div key={i} className="panel">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-app-secondaryBg text-base font-extrabold text-app-accentText">{i + 1}</div>
            <h3 className="mt-3 font-bold text-app-text">{s.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{s.d}</p>
          </div>
        ))}
      </div>

      {/* Benefits */}
      <h2 className="mt-14 text-center text-[26px] font-bold tracking-tight text-app-text">Network Benefits</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { t: "Channel growth audits", d: "Regular reviews of retention, click-through and topic performance with clear, prioritised next steps." },
          { t: "Brand-deal introductions", d: "We match network creators with sponsors in their niche and help negotiate fair rates." },
          { t: "Copyright & policy help", d: "Guidance on claims, strikes and appeals from people who handle them every week." },
          { t: "Thumbnail & title feedback", d: "Pre-publish feedback on packaging — the two things that decide whether a good video gets watched." },
          { t: "Creator community", d: "Private community of network creators for collaborations, feedback and shared learnings." },
          { t: "Marketplace advantage", d: "Network channels that later sell on ChaneelSwap get priority review and a verified track record buyers trust." },
        ].map((b) => (
          <div key={b.t} className="panel">
            <h3 className="font-bold text-app-text">{b.t}</h3>
            <p className="mt-1.5 text-sm leading-6 text-app-muted">{b.d}</p>
          </div>
        ))}
      </div>

      {/* Requirements */}
      <section className="panel mt-14">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Requirements</h2>
        <p className="mt-2 text-sm leading-6 text-app-muted">To keep support quality high, network places are limited to channels that meet these basics:</p>
        <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm leading-6 text-app-text/90 sm:grid-cols-2">
          <li>✓ At least 1,000 subscribers</li>
          <li>✓ Accepted into the YouTube Partner Program (monetized)</li>
          <li>✓ No active community-guideline or copyright strikes</li>
          <li>✓ Original content — no reused-content channels</li>
          <li>✓ Consistent uploads over the last 90 days</li>
          <li>✓ Channel owner applies directly (no third parties)</li>
        </ul>
        <button type="button" onClick={handleApply} className="btn-primary mt-6 !px-7 !py-3">
          {user ? "Apply to join the network" : "Sign in to apply"}
        </button>
        <p className="mt-2.5 text-xs text-app-muted">Applying is free and does not transfer any ownership of your channel.</p>
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion items={[
              { q: "Does joining the MCN mean giving up my channel?", a: "No. You keep full ownership and control of your channel and AdSense. The network provides support services — it never takes ownership of your channel or content." },
              { q: "What does it cost?", a: "Application is free. Network terms are explained clearly before you sign anything, and you can ask every question in writing first. There are no hidden lock-ins." },
              { q: "My channel has under 1,000 subscribers. Can I still join?", a: "Not yet — the network focuses on monetized channels so support can be practical. Meanwhile, our free tools and blog guides cover the growth basics, and you can apply as soon as you cross 1,000 subscribers and join the Partner Program." },
              { q: "Can I sell my channel later if I join?", a: "Yes. Network membership does not block a sale. In fact, a documented growth history and clean policy record usually make a channel more attractive to buyers on ChaneelSwap." },
              { q: "How long does application review take?", a: "Usually a few business days. We check content originality, policy standing and analytics consistency, then reply in your account notifications." },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
