"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PROMOTION_CATALOG, SERVICE_CATEGORIES, countries, formatUsd, languages, niches } from "@/lib/config";
import { useStore } from "@/lib/store";
import { uploadChannelArt } from "@/lib/storage";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import ThemedSelect from "@/components/ThemedSelect";

function Shell({ crumb, title, sub, steps, step, setStep, preview, children, onSaveDraft, footer }: any) {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:py-8">
      <p className="hidden text-sm text-app-muted sm:block">Sell <span className="mx-1">/</span> <span className="text-app-text">{crumb}</span></p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-app-text sm:text-[28px]">
            <span className="sm:hidden">List channel</span>
            <span className="hidden sm:inline">{title}</span>
          </h1>
          <p className="mt-1 hidden text-sm text-app-muted sm:block">{sub}</p>
        </div>
        <button type="button" onClick={onSaveDraft} className="rounded-xl border border-app-border px-3 py-2 text-sm font-semibold text-app-text sm:px-4 sm:py-2.5">
          <span className="sm:hidden">Save</span><span className="hidden sm:inline">Save &amp; exit</span>
        </button>
      </div>

      <div className="mt-5 border-t border-app-border pt-5 lg:hidden" aria-label={`Step ${step + 1} of ${steps.length}`}>
        <div className="flex items-end justify-between gap-3">
          <p className="text-sm font-bold text-app-text">Step {step + 1} of {steps.length}</p>
          <p className="text-right text-xs font-semibold text-app-muted">{steps[step].title}</p>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}>
          {steps.map((s: any, i: number) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Step ${i + 1}: ${s.title}`}
              onClick={() => i < step && setStep(i)}
              className={`h-1.5 rounded-full ${i <= step ? "bg-[#2952FF]" : "bg-app-border"}`}
              disabled={i >= step}
            />
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 pt-1 lg:grid-cols-[240px_minmax(0,1fr)_360px] lg:border-t lg:border-app-border lg:pt-6">
        <aside className="hidden lg:block">
          <ol className="space-y-1.5">
            {steps.map((s: any, i: number) => (
              <li key={s.title}>
                <button type="button" onClick={() => i < step && setStep(i)}
                  className={`flex w-full items-start gap-3 rounded-2xl px-3.5 py-3 text-left ${i === step ? "border border-app-border bg-app-surface" : ""}`}>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${i === step ? "bg-[#2952FF] text-white" : "border border-app-border text-app-muted"}`}>{i + 1}</span>
                  <span>
                    <span className={`block text-sm font-semibold ${i === step ? "text-app-text" : "text-app-muted"}`}>{s.title}</span>
                    <span className="block text-xs text-app-muted">{s.sub}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-5 rounded-2xl border border-[#2952FF]/40 bg-[#2952FF]/10 p-4">
            <p className="text-sm font-bold text-app-accentText">Pro tip</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-app-text">Listings with complete details sell <strong>2.4× faster</strong> than partial listings.</p>
            <Link href="/tools/channel-price-calculator" className="mt-3 block rounded-xl bg-[#2952FF] py-3 text-center text-sm font-bold text-white">Calculate Channel Price</Link>
          </div>
        </aside>
        <section>
          <p className="hidden text-xs font-bold uppercase tracking-wide text-app-accentText lg:block">Step {step + 1} of {steps.length}</p>
          <h2 className="mt-1.5 text-[24px] font-bold text-app-text">{steps[step].heading}</h2>
          <p className="mt-1 text-sm text-app-muted">{steps[step].desc}</p>
          <div className="mt-5">{children}</div>
          {footer}
        </section>
        <aside className="hidden lg:block">
          <p className="text-xs font-bold uppercase tracking-wide text-app-muted">Live listing preview</p>
          <div className="mt-3"><LiveListingPreview preview={preview} /></div>
        </aside>
      </div>
    </div>
  );
}

function Footer({ step, setStep, last, onContinue, continueLabel = "Continue", onSaveDraft }: any) {
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
      {step > 0 ? (
        <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl border border-app-border px-5 py-3 text-sm font-bold text-app-text">Back</button>
      ) : (
        <button type="button" onClick={onSaveDraft} className="rounded-xl bg-app-surface2 px-5 py-3 text-sm font-bold text-app-accentText sm:hidden">Save draft</button>
      )}
      <button type="button" onClick={onSaveDraft} className="hidden rounded-xl bg-app-surface2 px-5 py-3 text-sm font-bold text-app-accentText sm:block">Save draft</button>
      <button type="button" onClick={onContinue} className="rounded-xl bg-[#2952FF] px-6 py-3.5 text-sm font-bold text-white sm:px-6">{last ? continueLabel : "Continue →"}</button>
    </div>
  );
}

const panel = "rounded-3xl border border-app-border bg-app-surface p-5 lg:p-6 space-y-5";

function formatCompactNumber(value: string | number): string {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return String(value || "0");
  if (number >= 1000000) return `${(number / 1000000).toFixed(number >= 10000000 ? 1 : 2).replace(/\.?0+$/, "")}M`;
  if (number >= 1000) return `${(number / 1000).toFixed(number >= 10000 ? 1 : 2).replace(/\.?0+$/, "")}K`;
  return number.toLocaleString("en-US");
}

function LiveListingPreview({ preview, compact = false }: any) {
  return (
    <div>
      {compact && <p className="mb-3 text-[13px] font-bold uppercase tracking-[0.08em] text-app-muted">Live listing preview</p>}
      <div className={`overflow-hidden rounded-3xl border border-app-border bg-app-surface ${compact ? "" : "shadow-[var(--shadow)]"}`}>
        <div className={`relative overflow-hidden bg-[linear-gradient(145deg,#DCE9FF,#F5F8FF)] dark:bg-[linear-gradient(145deg,#172B55,#0B1323)] ${compact ? "aspect-[4/3.15] min-h-[280px] max-h-[360px]" : "h-[240px]"}`}>
          {preview.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-contain" />
          ) : (
            <div className="absolute inset-0 opacity-60 bg-[radial-gradient(circle_at_75%_25%,#ffffff_0,transparent_38%),linear-gradient(135deg,#C9DAFF,#EEF4FF)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <div className="mb-2 flex items-center gap-2">
              {preview.niche && <span className="rounded-md bg-black/65 px-2 py-1 text-[11px] font-semibold text-white">{preview.niche}</span>}
              {preview.badge === "Monetized" && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2BAF5B] text-sm font-black">$</span>}
            </div>
            <p className="truncate text-[18px] font-bold">{preview.name}</p>
          </div>
        </div>
        <div className="px-4 pb-4 pt-3">
          <div className="grid grid-cols-2 gap-3 border-b border-app-border pb-3 text-sm">
            <div><span className="block text-[11px] uppercase text-app-muted">Subs</span><strong className="mt-0.5 block text-app-text">{preview.leftValue}</strong></div>
            <div><span className="block text-[11px] uppercase text-app-muted">Lang</span><strong className="mt-0.5 block text-app-text">{preview.rightValue}</strong></div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className="flex-1 rounded-xl bg-[#2952FF] py-3.5 font-bold text-white">Buy {formatUsd(preview.price || 0)}</button>
            <button type="button" aria-label="Favourite" className="flex w-[54px] items-center justify-center rounded-xl border border-app-border bg-app-surface text-app-accentText">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 00-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 000-7.8z" /></svg>
            </button>
          </div>
          {preview.channelId && (
            <div className="mt-4 rounded-xl border border-app-border bg-app-surface2 px-4 py-3">
              <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-600">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4 4L19 6" /></svg>
                Auto-fetched from YouTube
              </p>
              <dl className="grid grid-cols-[130px_minmax(0,1fr)] gap-x-3 gap-y-2 text-[13px]">
                <dt className="text-app-muted">Channel ID</dt><dd className="truncate text-right font-semibold text-app-text">{preview.channelId}</dd>
                <dt className="text-app-muted">Channel name</dt><dd className="truncate text-right font-semibold text-app-text">{preview.name}</dd>
                <dt className="text-app-muted">Subscribers</dt><dd className="text-right font-semibold text-app-text">{preview.subscriberExact || preview.leftValue}</dd>
                <dt className="text-app-muted">Last upload</dt><dd className="text-right font-semibold text-app-text">{preview.lastUpload || "—"}</dd>
                <dt className="text-app-muted">Created</dt><dd className="text-right font-semibold text-app-text">{preview.createdDate || "—"}</dd>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SellChannelFlow() {
  const { user, createListing } = useStore();
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [subscriberAutoDetected, setSubscriberAutoDetected] = useState(false);
  const [f, setF] = useState({
    channelUrl: "", channelName: "", channelId: "", avatarUrl: "", lastUpload: "", createdDate: "",
    niche: niches[0], language: languages[0], country: countries[0], price: "", monetized: true,
    subscribers: "", monthlyRevenue: "", monthlyViews: "", description: "", analyticsNote: "",
    rpm: "", revenueLastYear: "", views48h: "", views28d: "", views365d: "",
    watch90d: "", watch365d: "", contentType: "Mixed", advancedFeatures: "",
    gender: "Male", ageFrom: "", ageTo: "", screenshotUrls: [] as string[],
    verificationCode: "", verified: false, instant: false, boost: "",
  });
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try { const d = localStorage.getItem("sell-channel-draft"); if (d) setF((p) => ({ ...p, ...JSON.parse(d) })); } catch {}
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { localStorage.setItem("sell-channel-draft", JSON.stringify(f)); } catch {}
    }, 500);
    return () => window.clearTimeout(timer);
  }, [f]);
  useEffect(() => {
    if (!/youtube\.com|youtu\.be/i.test(f.channelUrl)) return;
    const timer = window.setTimeout(async () => {
      setLookupBusy(true);
      try {
        const res = await fetch(`/api/youtube/channel?url=${encodeURIComponent(f.channelUrl)}`);
        const data = await res.json();
        if (!res.ok) return;
        const cleanChannelName = String(data.channelName || "")
          .replace(/&amp;/gi, "&")
          .replace(/&#39;|&apos;/gi, "'")
          .replace(/&quot;/gi, "\"")
          .replace(/&lt;/gi, "<")
          .replace(/&gt;/gi, ">")
          .replace(/\s*-\s*YouTube\s*$/i, "")
          .replace(/\s+/g, " ")
          .trim();
        const rawCount = String(data.subscriberCount || "");
        const countMatch = rawCount.match(/([\d,.]+)\s*([KMB])?/i);
        let subscriberCount = "";
        if (countMatch) {
          const base = Number(countMatch[1].replace(/,/g, ""));
          const suffix = (countMatch[2] || "").toUpperCase();
          subscriberCount = String(suffix === "K" ? Math.round(base * 1000)
            : suffix === "M" ? Math.round(base * 1000000)
            : suffix === "B" ? Math.round(base * 1000000000)
            : Math.round(base));
        }
        setF((p) => ({
          ...p,
          channelName: cleanChannelName || p.channelName,
          channelId: data.channelId || "",
          avatarUrl: data.avatarUrl || "",
          lastUpload: data.lastUpload ? new Date(data.lastUpload).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "",
          createdDate: data.createdDate || "",
          subscribers: subscriberCount || p.subscribers,
        }));
        setSubscriberAutoDetected(Boolean(subscriberCount));
      } catch {
        // Keep the manual fields usable if YouTube lookup is unavailable.
      } finally {
        setLookupBusy(false);
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [f.channelUrl]);
  const saveDraft = () => { try { localStorage.setItem("sell-channel-draft", JSON.stringify(f)); } catch {} toast("Draft saved", "success"); };
  const saveExit = () => { saveDraft(); router.push("/start-selling"); };

  if (!user) return (
    <div className="mx-auto max-w-[520px] px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-app-text">List your channel</h1>
      <p className="mt-2 text-sm text-app-muted">Sign in to list your channel — one account buys and sells.</p>
      <button type="button" onClick={() => openAuth("signin")} className="btn-primary mt-6 !px-8 !py-3.5">Sign in</button>
    </div>
  );

  const steps = [
    { title: "Connect channel", sub: "Paste your URL", heading: "Connect your YouTube channel", desc: "Paste the link to your channel — we'll auto-fetch your stats from YouTube." },
    { title: "Listing essentials", sub: "Price, niche, country", heading: "Listing essentials", desc: "The five required fields buyers filter and search by." },
    { title: "Channel stats", sub: "Analytics & audience", heading: "Channel stats", desc: "Be honest — buyers cross-check via the YouTube API. Optional but builds buyer trust." },
    { title: "Publish", sub: "Description & boosts", heading: "Publish your listing", desc: "Final touches — pitch, screenshots, ownership verification and optional boosts." },
  ];
  const listingPreview = {
    name: f.channelName || "Your channel name",
    badge: f.monetized ? "Monetized" : "Not monetized",
    leftLabel: "Subs",
    leftValue: formatCompactNumber(f.subscribers),
    subscriberExact: f.subscribers ? Number(f.subscribers).toLocaleString("en-US") : "0",
    rightLabel: "Price",
    rightValue: f.language,
    niche: f.niche,
    price: Number(f.price) || 0,
    channelId: f.channelId,
    avatarUrl: f.avatarUrl,
    lastUpload: f.lastUpload,
    createdDate: f.createdDate,
  };

  function next() {
    if (publishing) return;
    setError("");
    if (step === 0 && !/youtube\.com|youtu\.be/i.test(f.channelUrl)) return setError("Please paste a valid YouTube channel link.");
    if (step === 1) {
      if (!(Number(f.price) > 0)) return setError("Please enter an asking price above $0.");
    }
    if (step === 2) {
      if (!(Number(f.subscribers) > 0)) return setError("Please enter or auto-detect the subscriber count.");
    }
    if (step < 3) { saveDraft(); setStep(step + 1); return; }
    if (f.description.trim().length < 20) return setError("Please write a description of at least 20 characters.");
    if (f.screenshotUrls.length < 1) return setError("Minimum 1 screenshot is required");
    if (!f.verified) return setError("Verify ownership first: add the code to your channel description and choose Verify code.");
    setPublishing(true);
    let created;
    try { created = createListing({
      channelName: f.channelName.trim(), channelUrl: f.channelUrl.trim(), niche: f.niche, language: f.language,
      country: f.country, subscribers: Math.round(Number(f.subscribers)), monthlyRevenue: Number(f.monthlyRevenue),
      monthlyViews: Math.round(Number(f.monthlyViews)), monetized: f.monetized, price: Number(f.price),
      description: f.description.trim(), analyticsNote: f.analyticsNote || "No analytics screenshot uploaded yet.",
      rpm: Number(f.rpm) || 0,
      revenueLastYear: Number(f.revenueLastYear) || 0,
      views48h: Math.round(Number(f.views48h) || 0),
      views28d: Math.round(Number(f.views28d) || 0),
      views12m: Math.round(Number(f.views365d) || 0),
      watchTime90d: Math.round(Number(f.watch90d) || 0),
      watchTime12m: Math.round(Number(f.watch365d) || 0),
      contentType: f.contentType,
      audienceAgeFrom: Math.round(Number(f.ageFrom) || 0),
      audienceAgeTo: Math.round(Number(f.ageTo) || 0),
      advancedFeatures: f.advancedFeatures === "" ? 0 : Math.min(3, Math.max(0, Number(f.advancedFeatures))),
      instant: f.instant,
      verified: false,
      artworkUrl: f.avatarUrl || undefined,
      screenshotUrls: f.screenshotUrls,
    } as any); } catch (e) {
      setPublishing(false);
      setError(e instanceof Error ? e.message : "We couldn't publish your listing. Please try again.");
      return;
    }
    if (!created) {
      setPublishing(false);
      setError("You have reached the limit of 10 channel listings. Remove one from My Listings before adding another.");
      return;
    }
    try { localStorage.removeItem("sell-channel-draft"); } catch {}
    // Persist ownership verification server-side (re-checked there).
    try {
      const raw = Object.keys(localStorage).find((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
      const token = raw ? JSON.parse(localStorage.getItem(raw) || "{}")?.access_token : "";
      if (token) void fetch("/api/youtube/verify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ url: f.channelUrl, code: f.verificationCode, listingId: created.id }) });
    } catch {}
    toast("Listing submitted for review", "success");
    router.push(f.boost ? `/my-listings?promote=${encodeURIComponent(f.boost)}&listing=${created.id}` : "/my-listings");
  }

  return (
    <Shell crumb="List a YouTube channel" title="List your channel"
      sub="We'll guide you through 4 short steps — your draft is saved automatically."
      steps={steps} step={step} setStep={setStep} onSaveDraft={saveExit}
      preview={listingPreview}
      footer={<><Footer step={step} setStep={setStep} last={step === 3} onContinue={next} continueLabel={publishing ? "Publishing…" : "Publish listing"} onSaveDraft={saveDraft} />{error && <p role="alert" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">{error}</p>}</>}>
      {step === 0 && (
        <>
          <div className="rounded-3xl border border-app-border bg-app-surface p-5 sm:p-6">
            <p className="font-bold text-app-text">YouTube channel</p>
            <p className="mt-0.5 text-xs text-app-muted">Public channel link</p>
            <div className="mt-4">
              <label htmlFor="channelUrl" className="label !text-app-accentText">Channel URL <span className="text-red-500">*</span></label>
              <input id="channelUrl" className="input" placeholder="https://youtube.com/@yourchannel" value={f.channelUrl} onChange={(e) => set("channelUrl", e.target.value)} />
              <p className="mt-2 text-xs text-app-muted">Supported: channel links, @handles and youtu.be links.</p>
            </div>
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="subscribers" className="label !mb-0">Subscribers</label>
                {subscriberAutoDetected && f.subscribers && (
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Auto-detected</span>
                )}
              </div>
              <input
                id="subscribers"
                type="number"
                min="0"
                className="input mt-2"
                placeholder={lookupBusy ? "Detecting…" : "Enter subscriber count"}
                value={f.subscribers}
                onChange={(e) => {
                  set("subscribers", e.target.value);
                  setSubscriberAutoDetected(false);
                }}
              />
              <p className="mt-1.5 text-xs text-app-muted">
                {subscriberAutoDetected
                  ? "We pulled this from YouTube. You can correct it if needed."
                  : "YouTube did not return a value — enter the current subscriber count."}
              </p>
            </div>
            {lookupBusy && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-app-surface2 px-4 py-3 text-sm font-semibold text-app-muted">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-app-border border-t-[#2952FF]" />
                Looking up channel information…
              </div>
            )}
            {!lookupBusy && f.channelId && (
              <div className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4">
                <div className="flex items-center gap-3">
                  {f.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.avatarUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-contain" />
                  ) : (
                    <span className="h-12 w-12 shrink-0 rounded-full bg-app-surface2" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-app-text">{f.channelName}</p>
                    <p className="mt-0.5 truncate text-xs text-app-muted">{f.channelId}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-app-border pt-3 text-xs sm:grid-cols-4">
                  <div><span className="block text-app-muted">Subscribers</span><strong className="mt-0.5 block text-app-text">{f.subscribers || "—"}</strong></div>
                  <div><span className="block text-app-muted">Last upload</span><strong className="mt-0.5 block text-app-text">{f.lastUpload || "—"}</strong></div>
                  <div><span className="block text-app-muted">Created</span><strong className="mt-0.5 block text-app-text">{f.createdDate || "—"}</strong></div>
                  <div><span className="block text-app-muted">Status</span><strong className="mt-0.5 block text-emerald-600">Found</strong></div>
                </div>
              </div>
            )}
            {!lookupBusy && f.channelId && (
              <div className="mt-4 lg:hidden">
                <LiveListingPreview preview={listingPreview} compact />
              </div>
            )}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-app-border bg-app-surface px-4 py-4">
              <p className="text-sm font-bold text-app-text">Secure review</p>
              <p className="mt-1 text-xs leading-relaxed text-app-muted">Ownership is verified before the listing goes live.</p>
            </div>
            <div className="rounded-2xl border border-app-border bg-app-surface px-4 py-4">
              <p className="text-sm font-bold text-app-text">Free listing</p>
              <p className="mt-1 text-xs leading-relaxed text-app-muted">You pay no listing or commission fee.</p>
            </div>
          </div>
        </>
      )}
      {step === 1 && (
        <>
        <div className={panel}>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div><label className="label" htmlFor="niche">Niche</label>
              <ThemedSelect id="niche" className="input" value={f.niche} onChange={(e) => set("niche", e.target.value)}>{niches.map((n) => <option key={n} value={n}>{n}</option>)}</ThemedSelect></div>
            <div><label className="label" htmlFor="price">Price, USD</label>
              <input id="price" type="number" min="0" step="0.01" className="input" placeholder="Enter the amount" value={f.price} onChange={(e) => set("price", e.target.value)} /></div>
            <div><label className="label" htmlFor="country">Country</label>
              <ThemedSelect id="country" className="input" value={f.country} onChange={(e) => set("country", e.target.value)}>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</ThemedSelect></div>
            <div><label className="label" htmlFor="language">Language</label>
              <ThemedSelect id="language" className="input" value={f.language} onChange={(e) => set("language", e.target.value)}>{languages.map((l) => <option key={l} value={l}>{l}</option>)}</ThemedSelect></div>
          </div>
          <div>
            <p className="label">Monetization</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {[{ value: true, label: "Yes" }, { value: false, label: "No" }].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => set("monetized", option.value)}
                  aria-pressed={f.monetized === option.value}
                  className={`rounded-xl border-2 px-4 py-3 text-sm font-bold ${
                    f.monetized === option.value
                      ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]"
                      : "border-app-border bg-app-surface text-app-text"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-5 lg:hidden"><LiveListingPreview preview={listingPreview} compact /></div>
        </>
      )}
      {step === 2 && (
        <>
          <div className={panel}>
            <div>
              <h3 className="text-[17px] font-bold text-app-text">Monetization data</h3>
              <p className="mt-1 text-[13px] text-app-muted">Pulled from YouTube where possible — please confirm.</p>
              <div className="mt-4 grid grid-cols-1 gap-4">
                {[
                  ["rpm", "RPM, $", "Enter value"],
                  ["monthlyRevenue", "Revenue, monthly, $", "Enter value"],
                  ["revenueLastYear", "Revenue, last 365 days, $", "Enter value"],
                ].map(([key, label, placeholder]) => (
                  <div key={key}><label className="label" htmlFor={key}>{label}</label>
                    <input id={key} type="number" min="0" step="0.01" className="input" disabled={!f.monetized} placeholder={placeholder} value={(f as any)[key]} onChange={(e) => set(key, e.target.value)} /></div>
                ))}
              </div>
              {!f.monetized && <p className="mt-3 text-xs text-app-muted">You marked this channel as not monetized. These fields are disabled.</p>}
            </div>
            <div className="border-t border-app-border pt-5">
              <h3 className="text-[17px] font-bold text-app-text">Views &amp; watch time</h3>
              <p className="mt-1 text-[13px] text-app-muted">Pulled from YouTube where possible.</p>
              <div className="mt-4 grid grid-cols-1 gap-4">
                {[
                  ["views48h", "Views last 48h"],
                  ["views28d", "Views last 28 days"],
                  ["views365d", "Views last 365 days"],
                  ["watch90d", "Watch time last 90 days, h"],
                  ["watch365d", "Watch time last 365 days, h"],
                ].map(([key, label]) => (
                  <div key={key}><label className="label" htmlFor={key}>{label}</label>
                    <input id={key} type="number" min="0" className="input" placeholder="Enter value" value={(f as any)[key]} onChange={(e) => set(key, e.target.value)} /></div>
                ))}
              </div>
            </div>
            <div className="border-t border-app-border pt-5">
              <h3 className="text-[17px] font-bold text-app-text">Content &amp; audience</h3>
              <p className="mt-1 text-[13px] text-app-muted">Helps buyers filter by audience profile.</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="contentType">Content type</label>
                  <ThemedSelect id="contentType" className="input" value={f.contentType} onChange={(e) => set("contentType", e.target.value)}>
                    <option>Mixed</option><option>Long</option><option>Shorts</option>
                  </ThemedSelect></div>
                <div><label className="label" htmlFor="advancedFeatures">Advanced features enabled</label>
                  <ThemedSelect id="advancedFeatures" className="input" value={f.advancedFeatures} onChange={(e) => set("advancedFeatures", e.target.value)}>
                    <option value="">Select option</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
                  </ThemedSelect></div>
              </div>
              <p className="label mt-4">Gender of viewers</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {["Male", "Female"].map((gender) => (
                  <button key={gender} type="button" onClick={() => set("gender", gender)} aria-pressed={f.gender === gender}
                    className={`rounded-xl border-2 px-4 py-3 text-sm font-bold ${f.gender === gender ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]" : "border-app-border bg-app-surface text-app-text"}`}>{gender}</button>
                ))}
              </div>
              <p className="label mt-4">Age of viewers</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <input type="number" min="13" max="100" className="input" placeholder="from" value={f.ageFrom} onChange={(e) => set("ageFrom", e.target.value)} />
                <input type="number" min="13" max="100" className="input" placeholder="to" value={f.ageTo} onChange={(e) => set("ageTo", e.target.value)} />
              </div>
            </div>
          </div>
          <div className="mt-5 lg:hidden"><LiveListingPreview preview={listingPreview} compact /></div>
        </>
      )}
      {step === 3 && (
        <>
          <div className="space-y-5">
            <div className={panel}>
              <h3 className="text-[17px] font-bold text-app-text">Cover image</h3>
              <p className="text-[13px] text-app-muted">The image shown on your listing card. We auto-fill it from YouTube; you can replace it.</p>
              <div className="relative mt-3 overflow-hidden rounded-2xl border border-app-border">
                {f.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.avatarUrl} alt="" className="h-[220px] w-full bg-app-surface2 object-contain sm:h-[280px]" />
                ) : (
                  <div className="h-[220px] bg-[linear-gradient(135deg,#C9DAFF,#EEF4FF)] sm:h-[280px]" />
                )}
                {f.avatarUrl && (
                  <button type="button" onClick={() => set("avatarUrl", "")} aria-label="Remove cover image"
                    className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-lg text-white">×</button>
                )}
              </div>
              <label className="mt-3 flex cursor-pointer items-center justify-center rounded-xl border border-app-border bg-app-surface2 px-4 py-3 text-sm font-bold text-app-accentText">
                Replace cover image (PNG or JPG, up to 10 MB)
                <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
                  const r = await uploadChannelArt(user.id, file);
                  if (r?.ok && r.publicUrl) set("avatarUrl", r.publicUrl);
                  else toast(r?.error || "Cover image upload failed", "error");
                }} />
              </label>
            </div>
            <div className={panel}>
              <label className="label" htmlFor="description">Description</label>
              <textarea id="description" className="input min-h-[220px]" placeholder="Tell buyers about your channel: content style, audience, growth, why you are selling…" value={f.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div className={panel}>
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-[17px] font-bold text-app-text">Analytics screenshots</h3><p className="mt-1 text-[13px] text-app-muted">Upload as many YouTube Studio screenshots as you like.</p></div>
                <span className="shrink-0 text-xs text-app-muted">{f.screenshotUrls.length} uploaded</span>
              </div>
              <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-app-border px-5 py-8 text-center"
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => { e.preventDefault(); const urls: string[] = [];
                  for (const file of Array.from(e.dataTransfer.files || [])) { const r = await uploadChannelArt(user.id, file);
                    if (r?.ok && r.publicUrl) urls.push(r.publicUrl); else if (r?.error) toast(r.error, "error"); }
                  if (urls.length) set("screenshotUrls", [...f.screenshotUrls, ...urls]); }}>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-app-surface2 text-app-accentText">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L7 9m5-5l5 5M5 15v4h14v-4" /></svg>
                </span>
                <strong className="mt-3 text-sm text-app-text">Drop files or click to upload</strong>
                <span className="mt-1 text-xs text-app-muted">PNG, JPG up to 10 MB each. Multiple files allowed.</span>
                <input type="file" accept="image/png,image/jpeg" multiple className="hidden" onChange={async (e) => {
                  const files = Array.from(e.target.files || []); e.target.value = "";
                  const urls: string[] = [];
                  for (const file of files) {
                    const r = await uploadChannelArt(user.id, file);
                    if (r?.ok && r.publicUrl) urls.push(r.publicUrl);
                    else if (r?.error) toast(r.error, "error");
                  }
                  if (urls.length) set("screenshotUrls", [...f.screenshotUrls, ...urls]);
                }} />
              </label>
              {f.screenshotUrls.length > 0 && (
                <div className="mt-3 space-y-3">
                  {f.screenshotUrls.map((url: string, i: number) => (
                    <div key={url} className="relative overflow-hidden rounded-xl border border-app-border bg-app-surface2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Analytics screenshot ${i + 1}`} className="h-auto max-h-[520px] w-full object-contain" />
                      <button type="button" onClick={() => set("screenshotUrls", f.screenshotUrls.filter((_: string, index: number) => index !== i))}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm text-white" aria-label="Remove screenshot">×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className={panel}>
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-[17px] font-bold text-app-text">Verify ownership</h3><p className="mt-1 text-[13px] text-app-muted">Add the one-time code to your channel description, then verify.</p></div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${f.verified ? "bg-emerald-500/15 text-emerald-500" : "bg-app-surface2 text-app-muted"}`}>{f.verified ? "Verified" : "Not verified"}</span>
              </div>
              <label className="label mt-4" htmlFor="verificationCode">Verification Code*</label>
              <p className="text-xs text-app-muted">Please confirm that you're the channel owner by placing this code in the description</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-2 rounded-xl border border-app-border bg-app-surface2 px-3 py-2.5">
                  <button type="button" onClick={() => { set("verificationCode", String(Math.floor(10000 + Math.random() * 90000))); set("verified", false); }}
                    className="min-w-0 flex-1 text-left text-sm font-bold text-app-text">
                    {f.verificationCode || "Generate a code"}
                  </button>
                  {f.verificationCode && (
                    <button type="button" aria-label="Copy verification code" onClick={async () => {
                      try { await navigator.clipboard.writeText(f.verificationCode); toast("Verification code copied", "success"); }
                      catch { toast("Could not copy the code", "error"); }
                    }} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-app-border text-app-accentText">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9"/></svg>
                    </button>
                  )}
                </div>
                <button type="button" disabled={!f.verificationCode || !f.channelUrl || verifyBusy} onClick={async () => {
                  setVerifyBusy(true); setError("");
                  try {
                    const res = await fetch("/api/youtube/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: f.channelUrl, code: f.verificationCode }) });
                    const result = await res.json();
                    if (!res.ok) throw new Error(result.error || "Verification failed.");
                    set("verified", Boolean(result.verified));
                    if (result.verified) toast(result.message, "success"); else setError(result.message);
                  } catch (e) { setError(e instanceof Error ? e.message : "Verification failed. Try again."); }
                  finally { setVerifyBusy(false); }
                }} className="w-full rounded-xl bg-[#2952FF] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
                  {verifyBusy ? "Checking channel…" : "Verify code"}
                </button>
              </div>
              <a href={f.channelId ? `https://studio.youtube.com/channel/${f.channelId}/edit` : "https://studio.youtube.com/"} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-app-border px-3 py-2 text-xs font-semibold text-app-accentText">Open YouTube Studio</a>
              <p className="mt-2 text-xs leading-relaxed text-app-muted">1. Copy the code. 2. Add it to your public channel description and save. 3. Choose Verify code. If verification is unavailable, our review team checks ownership before approval.</p>
            </div>
            <div className={panel}>
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-[17px] font-bold text-app-text">Instant sell</h3><p className="mt-1 text-[13px] text-app-muted">Buyers purchase in one click. We connect after publish.</p></div>
                <button type="button" role="switch" aria-checked={f.instant} onClick={() => set("instant", !f.instant)}
                  className={`toggle ${f.instant ? "data-[on=true]:bg-[#2952FF]" : ""}`} data-on={f.instant} />
              </div>
            </div>
            <div className={panel}>
              <h3 className="text-[17px] font-bold text-app-text">Boost your listing</h3>
              <p className="mt-1 text-[13px] text-app-muted">Optional. Listings with at least one boost sell faster.</p>
              <div className="mt-4 space-y-3">
                {Object.entries(PROMOTION_CATALOG).map(([id, promo]) => (
                  <button key={id} type="button" onClick={() => set("boost", f.boost === id ? "" : id)} aria-pressed={f.boost === id}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left ${f.boost === id ? "border-[var(--selected-border)] bg-[var(--selected-bg)]" : "border-app-border bg-app-surface"}`}>
                    <span className="min-w-0 flex-1"><strong className="block text-sm text-app-text">{promo.label}</strong><span className="mt-0.5 block text-xs text-app-muted">{promo.blurb}</span></span>
                    <span className="rounded-lg bg-[#2952FF] px-3 py-2 text-xs font-bold text-white">{promo.price ? formatUsd(promo.price) : "Free"}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 lg:hidden"><LiveListingPreview preview={listingPreview} compact /></div>
        </>
      )}
      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-[#3A1A1A] dark:text-[#FF8A80]">{error}</p>}
    </Shell>
  );
}

export function SellServiceFlow() {
  const { user, createService } = useStore();
  const { openAuth } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [f, setF] = useState({ category: SERVICE_CATEGORIES[0], title: "", excerpt: "", description: "", price: "", deliveryDays: "3" });
  const set = (k: string, v: any) => setF((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    try { const d = localStorage.getItem("sell-service-draft"); if (d) setF((p) => ({ ...p, ...JSON.parse(d) })); } catch {}
  }, []);
  const saveDraft = () => { try { localStorage.setItem("sell-service-draft", JSON.stringify(f)); } catch {} toast("Draft saved", "success"); };
  const saveExit = () => { saveDraft(); router.push("/start-selling"); };

  if (!user) return (
    <div className="mx-auto max-w-[520px] px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-app-text">List your service</h1>
      <p className="mt-2 text-sm text-app-muted">Sign in to list your service — one account buys and sells.</p>
      <button type="button" onClick={() => openAuth("signin")} className="btn-primary mt-6 !px-8 !py-3.5">Sign in</button>
    </div>
  );

  const steps = [
    { title: "Service basics", sub: "Category, price, delivery", heading: "Service basics", desc: "What you offer, your price and delivery time." },
    { title: "Pitch & publish", sub: "Summary & description", heading: "Pitch & publish", desc: "Sell it in a summary and a clear description." },
  ];

  function next() {
    setError("");
    if (step === 0) {
      if (f.title.trim().length < 5) return setError("Please give your service a title of at least 5 characters.");
      if (!(Number(f.price) > 0)) return setError("Please enter a price above $0.");
      const d = Number(f.deliveryDays);
      if (!(d >= 1 && d <= 90)) return setError("Please enter a delivery time between 1 and 90 days.");
      saveDraft(); setStep(1); return;
    }
    if (f.excerpt.trim().length < 10) return setError("Please write a short summary of at least 10 characters.");
    if (f.description.trim().length < 20) return setError("Please describe your service in at least 20 characters.");
    createService({ category: f.category, title: f.title.trim(), excerpt: f.excerpt.trim(), description: f.description.trim(), price: Number(f.price), deliveryDays: Math.round(Number(f.deliveryDays)) });
    try { localStorage.removeItem("sell-service-draft"); } catch {}
    toast("Service submitted for review", "success");
    router.push("/services");
  }

  return (
    <Shell crumb="List a YouTube service" title="List your service"
      sub="We'll guide you through 2 short steps — your draft is saved automatically."
      steps={steps} step={step} setStep={setStep} onSaveDraft={saveExit}
      preview={{ name: f.title || "Your service title", badge: f.category, leftLabel: "Delivery", leftValue: `${f.deliveryDays || "—"} days`, rightLabel: "Category", rightValue: f.category, price: Number(f.price) || 0 }}
      footer={<Footer step={step} setStep={setStep} last={step === 1} onContinue={next} continueLabel="Publish service" onSaveDraft={saveDraft} />}>
      {step === 0 ? (
        <div className={panel}>
          <div><label className="label" htmlFor="svcTitle">Service title</label>
            <input id="svcTitle" className="input" placeholder="e.g. Professional YouTube video editing with thumbnails" value={f.title} onChange={(e) => set("title", e.target.value)} /></div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div><label className="label" htmlFor="svcCategory">Category</label>
              <ThemedSelect id="svcCategory" className="input" value={f.category} onChange={(e) => set("category", e.target.value)}>{SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</ThemedSelect></div>
            <div><label className="label" htmlFor="svcPrice">Price (USD)</label>
              <input id="svcPrice" type="number" min="0" step="0.01" className="input" placeholder="e.g. 50" value={f.price} onChange={(e) => set("price", e.target.value)} /></div>
            <div><label className="label" htmlFor="svcDeliveryDays">Delivery time (days)</label>
              <input id="svcDeliveryDays" type="number" min="1" max="90" className="input" value={f.deliveryDays} onChange={(e) => set("deliveryDays", e.target.value)} /></div>
          </div>
        </div>
      ) : (
        <div className={panel}>
          <div><label className="label" htmlFor="svcExcerpt">Short summary</label>
            <input id="svcExcerpt" className="input" placeholder="One line buyers see on your service card" value={f.excerpt} onChange={(e) => set("excerpt", e.target.value)} /></div>
          <div><label className="label" htmlFor="svcDescription">Description</label>
            <textarea id="svcDescription" className="input min-h-[140px]" placeholder="What exactly do you deliver? Include revisions, formats, what you need from the buyer…" value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          <p className="text-sm text-app-muted">New services start as <strong className="text-app-text">pending</strong> while our team reviews them, and every order is paid through escrow.</p>
        </div>
      )}
      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-[#3A1A1A] dark:text-[#FF8A80]">{error}</p>}
    </Shell>
  );
}
