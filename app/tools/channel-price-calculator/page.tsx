"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatUsd, niches } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb, fmtNum } from "../../buy/ui";
import ThemedSelect from "../../../components/ThemedSelect";

const NICHE_MULT: Record<string, number> = {
  Finance: 1.2, Business: 1.15, Tech: 1.1, Education: 1.05, News: 0.95,
  Gaming: 0.9, Entertainment: 0.85, Music: 0.85, Fitness: 1.0, Travel: 0.95,
  Cooking: 1.0, Lifestyle: 0.95,
};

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

export default function ChannelPriceCalculatorPage() {
  const [subs, setSubs] = useState("50000");
  const [revenue, setRevenue] = useState("400");
  const [views, setViews] = useState("300000");
  const [niche, setNiche] = useState("Tech");
  const [monetized, setMonetized] = useState(true);
  const [geo, setGeo] = useState<"tier1" | "tier2" | "tier3">("tier2");
  const [age, setAge] = useState<"new" | "1-2" | "2-4" | "4+">("2-4");
  const [strikes, setStrikes] = useState("0");
  const [trend, setTrend] = useState<"growing" | "stable" | "declining">("stable");

  const result = useMemo(() => {
    const s = Math.max(0, Number(subs) || 0);
    const rev = Math.max(0, Number(revenue) || 0);
    const v = Math.max(0, Number(views) || 0);
    const strikeCount = Math.max(0, Math.min(3, Number(strikes) || 0));

    const factors: { label: string; effect: string }[] = [];
    let low: number, high: number, method: string;

    if (rev > 70) {
      method = "Revenue multiple (revenue above $70/month is the primary driver)";
      low = rev * 24;
      high = rev * 36;
      factors.push({ label: "Base: monthly revenue × 24–36", effect: `${formatUsd(low)} – ${formatUsd(high)}` });
    } else {
      method = "Per-subscriber base (revenue at or below $70/month)";
      const dpsLow = monetized ? 0.06 : 0.025;
      const dpsHigh = monetized ? 0.14 : 0.07;
      low = s * dpsLow;
      high = s * dpsHigh;
      factors.push({ label: `Base: ${fmtNum(s)} subscribers × $${dpsLow}–$${dpsHigh}`, effect: `${formatUsd(Math.round(low))} – ${formatUsd(Math.round(high))}` });
    }

    const nicheMult = NICHE_MULT[niche] ?? 1;
    low *= nicheMult; high *= nicheMult;
    factors.push({ label: `Niche (${niche})`, effect: `× ${nicheMult.toFixed(2)}` });

    const geoMult = geo === "tier1" ? 1.3 : geo === "tier3" ? 0.8 : 1.0;
    low *= geoMult; high *= geoMult;
    factors.push({ label: geo === "tier1" ? "Audience: Tier 1 (US/UK/CA/AU/Gulf)" : geo === "tier3" ? "Audience: Tier 3 (low ad-spend regions)" : "Audience: Tier 2 (mixed)", effect: `× ${geoMult.toFixed(1)}` });

    if (v > 0 && s > 0) {
      const viewsPerSub = v / s;
      const viewMult = viewsPerSub >= 8 ? 1.1 : viewsPerSub < 1.5 ? 0.9 : 1.0;
      low *= viewMult; high *= viewMult;
      factors.push({ label: `Engagement: ${viewsPerSub.toFixed(1)} monthly views per subscriber`, effect: `× ${viewMult.toFixed(1)}` });
    }

    const ageMult = age === "4+" ? 1.2 : age === "2-4" ? 1.1 : age === "1-2" ? 1.05 : 1.0;
    low *= ageMult; high *= ageMult;
    factors.push({ label: `Channel age (${age === "new" ? "under 1 year" : age + " years"})`, effect: ageMult === 1 ? "× 1.0" : `+${Math.round((ageMult - 1) * 100)}%` });

    if (strikeCount > 0) {
      low *= 0.65; high *= 0.65;
      factors.push({ label: `Active strikes (${strikeCount})`, effect: "× 0.65" });
    }

    const trendMult = trend === "growing" ? 1.2 : trend === "declining" ? 0.9 : 1.0;
    low *= trendMult; high *= trendMult;
    factors.push({ label: `Upload & views trend (${trend})`, effect: trend === "growing" ? "+20%" : trend === "declining" ? "−10%" : "× 1.0" });

    low = Math.max(0, Math.round(low));
    high = Math.max(low, Math.round(high));
    return { low, high, mid: Math.round((low + high) / 2), method, factors };
  }, [subs, revenue, views, niche, monetized, geo, age, strikes, trend]);

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "Channel Price Calculator" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">Channel Price Calculator</h1>
      <p className="mx-auto mt-3 max-w-3xl text-center text-[15px] leading-7 text-app-muted">
        Estimate a fair price range for a YouTube channel. When monthly revenue passes $70 it becomes the main
        driver (24–36× monthly income); below that, value comes from the subscriber base. Audience geography,
        strikes, age, niche and growth trend adjust the range.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form */}
        <form className="panel space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pc-subs">Subscribers</label>
              <input id="pc-subs" className="input" type="number" min="0" value={subs} onChange={(e) => setSubs(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pc-rev">Monthly revenue (USD)</label>
              <input id="pc-rev" className="input" type="number" min="0" value={revenue} onChange={(e) => setRevenue(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pc-views">Monthly views</label>
              <input id="pc-views" className="input" type="number" min="0" value={views} onChange={(e) => setViews(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pc-niche">Niche</label>
              <ThemedSelect id="pc-niche" className="input" value={niche} onChange={(e) => setNiche(e.target.value)}>
                {niches.map((n) => <option key={n} value={n}>{n}</option>)}
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="pc-geo">Audience country tier</label>
              <ThemedSelect id="pc-geo" className="input" value={geo} onChange={(e) => setGeo(e.target.value as typeof geo)}>
                <option value="tier1">Tier 1 — US, UK, Canada, Australia, Gulf (×1.3)</option>
                <option value="tier2">Tier 2 — mixed / mid ad-spend (×1.0)</option>
                <option value="tier3">Tier 3 — low ad-spend regions (×0.8)</option>
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="pc-age">Channel age</label>
              <ThemedSelect id="pc-age" className="input" value={age} onChange={(e) => setAge(e.target.value as typeof age)}>
                <option value="new">Under 1 year</option>
                <option value="1-2">1–2 years (+5%)</option>
                <option value="2-4">2–4 years (+10%)</option>
                <option value="4+">4+ years (+20%)</option>
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="pc-strikes">Active strikes</label>
              <ThemedSelect id="pc-strikes" className="input" value={strikes} onChange={(e) => setStrikes(e.target.value)}>
                <option value="0">None</option>
                <option value="1">1 strike (×0.65)</option>
                <option value="2">2 strikes (×0.65)</option>
                <option value="3">3 strikes (×0.65)</option>
              </ThemedSelect>
            </div>
            <div>
              <label className="label" htmlFor="pc-trend">Upload / views trend</label>
              <ThemedSelect id="pc-trend" className="input" value={trend} onChange={(e) => setTrend(e.target.value as typeof trend)}>
                <option value="growing">Growing (+20%)</option>
                <option value="stable">Stable</option>
                <option value="declining">Declining (−10%)</option>
              </ThemedSelect>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-app-surface2 px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-app-text">Monetized (Partner Program)</div>
              <div className="text-xs text-app-muted">Raises the per-subscriber base when revenue is low</div>
            </div>
            <button type="button" role="switch" aria-checked={monetized} data-on={monetized} onClick={() => setMonetized((v) => !v)} className="toggle" aria-label="Monetized" />
          </div>
        </form>

        {/* Result */}
        <div className="panel">
          <h2 className="stat-label">Estimated value</h2>
          <div className="mt-2 text-3xl font-extrabold text-app-text sm:text-4xl">
            {formatUsd(result.low)} – {formatUsd(result.high)}
          </div>
          <p className="mt-1.5 text-sm text-app-muted">
            Midpoint {formatUsd(result.mid)} · Method: {result.method}
          </p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-app-surface2" aria-hidden>
            <div className="h-full rounded-full bg-brand-gradient" style={{ width: "100%" }} />
          </div>
          <h3 className="mt-6 font-bold text-app-text">Factor breakdown</h3>
          <ul className="mt-3 space-y-2.5">
            {result.factors.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-app-surface2 px-3.5 py-2.5 text-sm">
                <span className="text-app-text/90">{f.label}</span>
                <span className="shrink-0 font-bold text-app-accentText">{f.effect}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/sell" className="btn-primary">Sell at this value</Link>
            <Link href="/listings" className="btn-secondary">Compare live listings</Link>
          </div>
          <p className="mt-3 text-xs leading-5 text-app-muted">
            Estimates are guidance, not a guaranteed sale price. Brand-deal potential, content quality and negotiation
            also move real prices.
          </p>
        </div>
      </div>

      {/* Price by subscribers table */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Typical Price by Subscriber Count</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-app-muted">
          Reference ranges before geography, niche and trend adjustments. Monetized channels with real revenue are
          priced mainly on income, so treat the right column as a floor check rather than a cap.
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

      <section className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Revenue beats subscribers", d: "Once a channel earns more than about $70 a month, buyers price the income stream (24–36× monthly revenue) rather than the subscriber count." },
          { t: "Geography moves prices ±30%", d: "Tier 1 audiences multiply value by 1.3; Tier 3 audiences by 0.8. The same views are simply worth different money to advertisers." },
          { t: "Strikes are expensive", d: "An active strike cuts estimated value to 65% — it threatens monetization and signals policy risk. Clean channels keep their premium." },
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
          <FaqAccordion items={[
              { q: "Why does revenue matter more than subscribers?", a: "Subscribers who never watch produce no income. Buyers pay for predictable cash flow, so once monthly revenue passes roughly $70, the 24–36× revenue multiple is a better predictor of sale price than audience size." },
              { q: "My channel earns nothing yet — is it worthless?", a: "No. Below the revenue threshold the calculator prices the audience itself: roughly $0.025–$0.07 per subscriber non-monetized, and $0.06–$0.14 when monetized, before niche and geography adjustments." },
              { q: "How much does channel age add?", a: "Older channels carry trust and back-catalogue watch time. The calculator adds 5% at 1–2 years, 10% at 2–4 years and 20% beyond 4 years, provided uploads are still active." },
              { q: "What does a growing trend add?", a: "A channel whose views and uploads are trending up earns a 20% premium — buyers pay for momentum they can continue. A declining trend subtracts 10%." },
              { q: "Can I list my channel at the calculator's price?", a: "Yes — pricing inside the range is the fastest route to a sale. List for free on the Sell page, and consider a due diligence report to earn the Verified badge and support your price with checked facts." },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
