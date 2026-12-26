"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatUsd } from "@/lib/config";
import FaqAccordion from "@/components/FaqAccordion";
import { Breadcrumb, fmtNum } from "../../buy/ui";
import ThemedSelect from "../../../components/ThemedSelect";

const RPM_TABLE = [
  { niche: "Finance", low: 15, high: 25 },
  { niche: "Tech", low: 8, high: 15 },
  { niche: "Education", low: 7, high: 12 },
  { niche: "Business", low: 10, high: 18 },
  { niche: "Health & Fitness", low: 5, high: 10 },
  { niche: "Travel", low: 4, high: 8 },
  { niche: "Cooking", low: 3, high: 7 },
  { niche: "Gaming", low: 2, high: 5 },
  { niche: "Music", low: 1, high: 3 },
  { niche: "Entertainment", low: 1, high: 3 },
];

const SHORTS_FACTOR = 0.06;

export default function YoutubeMoneyCalculatorPage() {
  const [views, setViews] = useState(500000);
  const [type, setType] = useState<"long" | "shorts">("long");
  const [niche, setNiche] = useState("Tech");
  const [rpmOverride, setRpmOverride] = useState("");

  const row = RPM_TABLE.find((r) => r.niche === niche) ?? RPM_TABLE[1];
  const baseRpm = rpmOverride ? Math.max(0, Number(rpmOverride) || 0) : (row.low + row.high) / 2;
  const effectiveRpm = type === "shorts" ? baseRpm * SHORTS_FACTOR : baseRpm;

  const result = useMemo(() => {
    // Revenue = Views × RPM ÷ 1000 × 0.55 (creator share after platform costs/fees estimate)
    const monthly = (views * effectiveRpm) / 1000 * 0.55;
    return {
      monthly,
      daily: monthly / 30,
      weekly: monthly / 4.345,
      yearly: monthly * 12,
      lowMonthly: (views * (type === "shorts" ? row.low * SHORTS_FACTOR : row.low)) / 1000 * 0.55,
      highMonthly: (views * (type === "shorts" ? row.high * SHORTS_FACTOR : row.high)) / 1000 * 0.55,
    };
  }, [views, effectiveRpm, type, row]);

  const money = (n: number) => formatUsd(Math.round(n * 100) / 100);

  return (
    <div className="mx-auto max-w-site px-4 py-5 sm:px-6 sm:py-8">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "YouTube Money Calculator" }]} />
      <h1 className="mt-6 text-center text-[30px] font-bold tracking-tight text-app-text sm:text-4xl">YouTube Money Calculator</h1>
      <p className="mx-auto mt-3 max-w-3xl text-center text-[15px] leading-7 text-app-muted">
        Estimate ad earnings from views. Revenue = Views × RPM ÷ 1,000 × 0.55, where RPM is what creators earn per
        thousand views in each niche. Shorts earn a small fraction of long-form RPM, so the format matters as much
        as the view count.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form className="panel space-y-5" onSubmit={(e) => e.preventDefault()}>
          <div>
            <label className="label" htmlFor="mc-views">Monthly views: {fmtNum(views)}</label>
            <input
              id="mc-views"
              type="range"
              min="1000"
              max="10000000"
              step="1000"
              value={views}
              onChange={(e) => setViews(Number(e.target.value))}
              className="w-full accent-[#2952FF]"
            />
            <input
              className="input mt-2"
              type="number"
              min="0"
              value={views}
              onChange={(e) => setViews(Math.max(0, Number(e.target.value) || 0))}
              aria-label="Monthly views (number)"
            />
          </div>
          <div>
            <span className="label">Content type</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: "long", label: "Long-form videos" },
                  { key: "shorts", label: "Shorts" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setType(t.key)}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${type === t.key ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]" : "border-app-border bg-app-surface text-app-text hover:border-app-accent"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {type === "shorts" && (
              <p className="mt-2 text-xs text-app-muted">Shorts RPM is typically only a few cents per thousand views — modelled here at 6% of the long-form niche RPM.</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="mc-niche">Niche (sets the RPM range)</label>
            <ThemedSelect id="mc-niche" className="input" value={niche} onChange={(e) => { setNiche(e.target.value); setRpmOverride(""); }}>
              {RPM_TABLE.map((r) => (
                <option key={r.niche} value={r.niche}>{r.niche} — ${r.low}–${r.high} RPM</option>
              ))}
            </ThemedSelect>
          </div>
          <div>
            <label className="label" htmlFor="mc-rpm">Custom RPM (optional, overrides the niche midpoint)</label>
            <input id="mc-rpm" className="input" type="number" min="0" step="0.1" placeholder={`Niche midpoint: $${baseRpm.toFixed(2)}`} value={rpmOverride} onChange={(e) => setRpmOverride(e.target.value)} />
          </div>
        </form>

        <div className="panel">
          <h2 className="stat-label">Estimated earnings</h2>
          <div className="mt-2 text-3xl font-extrabold text-app-text sm:text-4xl">{money(result.monthly)}<span className="text-base font-semibold text-app-muted"> / month</span></div>
          <p className="mt-1.5 text-sm text-app-muted">
            At an effective RPM of ${effectiveRpm.toFixed(2)} · likely range {money(result.lowMonthly)} – {money(result.highMonthly)} per month for {niche}.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[
              { label: "Daily", value: result.daily },
              { label: "Weekly", value: result.weekly },
              { label: "Monthly", value: result.monthly },
              { label: "Yearly", value: result.yearly },
            ].map((r) => (
              <div key={r.label} className="rounded-xl bg-app-surface2 px-4 py-3">
                <div className="text-xl font-extrabold text-app-text">{money(r.value)}</div>
                <div className="stat-label mt-0.5">{r.label}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-lg bg-app-secondaryBg px-3.5 py-2.5 text-sm text-app-text/85">
            A channel earning {money(result.monthly)} a month could sell for roughly{" "}
            <strong>{formatUsd(Math.round(result.monthly * 24))} – {formatUsd(Math.round(result.monthly * 36))}</strong>{" "}
            (24–36× monthly revenue). Check it in the price calculator.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/tools/channel-price-calculator" className="btn-calc">Channel Price Calculator</Link>
            <Link href="/buy/monetized" className="btn-secondary">Browse monetized channels</Link>
          </div>
        </div>
      </div>

      {/* RPM table */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight text-app-text">Typical RPM by Niche</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-app-muted">
          Long-form RPM ranges for audiences in higher ad-spend countries. Your real RPM also depends on watch time,
          video length, seasonality and how many views come from each country.
        </p>
        <div className="card mt-5 overflow-x-auto">
          <table className="compare-table w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr>
                <th className="px-4 py-3 font-bold text-app-text">Niche</th>
                <th className="px-4 py-3 font-bold text-app-text">RPM range</th>
                <th className="px-4 py-3 font-bold text-app-text">Earnings at 100k views/mo</th>
              </tr>
            </thead>
            <tbody>
              {RPM_TABLE.map((r) => (
                <tr key={r.niche} className={`border-t border-app-border ${r.niche === niche ? "bg-app-secondaryBg/50" : ""}`}>
                  <td className="px-4 py-3 font-semibold text-app-text">{r.niche}</td>
                  <td className="px-4 py-3 text-app-muted">${r.low} – ${r.high}</td>
                  <td className="px-4 py-3 text-app-muted">{money((100000 * r.low) / 1000 * 0.55)} – {money((100000 * r.high) / 1000 * 0.55)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-3xl">
        <h2 className="text-[24px] font-bold tracking-tight text-app-text">Frequently Asked Questions</h2>
        <div className="mt-5">
          <FaqAccordion items={[
              { q: "What is the difference between CPM and RPM?", a: "CPM is what advertisers pay per thousand ad impressions. RPM is what you, the creator, actually keep per thousand views after YouTube's share and unmonetized views. RPM is the number that matters for earnings." },
              { q: "Why do Shorts earn so much less?", a: "Shorts ads are pooled and split across the whole Shorts feed, so per-view payouts are a few cents per thousand views. Shorts are best used to grow subscribers who then watch long-form videos." },
              { q: "Why does the formula multiply by 0.55?", a: "It is a conservative creator-share factor that accounts for YouTube's revenue share already reflected in RPM definitions, plus views that serve no ads. It keeps estimates realistic rather than optimistic." },
              { q: "Which niche earns the most per view?", a: "Finance leads at roughly $15–$25 RPM because advertisers compete for high-value customers. Tech, business and education follow. Entertainment and music sit at the low end despite huge view counts." },
              { q: "How can I raise my RPM?", a: "Make longer videos that hold watch time past 8 minutes for mid-roll ads, target Tier 1 audiences with English content where it fits your niche, and choose topics advertisers bid on — tutorials, reviews and finance outperform generic entertainment." },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
