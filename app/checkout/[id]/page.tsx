"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import CoinIcon from "@/components/CoinIcon";
import ThemedSelect from "@/components/ThemedSelect";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthProvider";
import { getSession } from "@/lib/auth";

const COINS: { coin: string; networks: { label: string; code: string }[] }[] = [
  { coin: "BTC", networks: [{ label: "BTC", code: "btc" }] },
  { coin: "USDT", networks: [
    { label: "BSC (BEP20)", code: "usdtbsc" }, { label: "Tron (TRC20)", code: "usdttrc20" },
    { label: "Ethereum (ERC20)", code: "usdterc20" }, { label: "Polygon", code: "usdtmatic" },
    { label: "Solana", code: "usdtsol" }, { label: "Avalanche C-Chain", code: "usdtavaxc" }] },
  { coin: "LTC", networks: [{ label: "LTC", code: "ltc" }] },
  { coin: "TRX", networks: [{ label: "Tron (TRC20)", code: "trx" }] },
  { coin: "ETH", networks: [{ label: "ERC20", code: "eth" }] },
  { coin: "XMR", networks: [{ label: "Monero", code: "xmr" }] },
  { coin: "USDC", networks: [
    { label: "ERC20", code: "usdc" }, { label: "BEP20", code: "usdcbsc" }, { label: "Solana", code: "usdcsol" }] },
  { coin: "SOL", networks: [{ label: "Solana", code: "sol" }] },
  { coin: "BNB", networks: [{ label: "BEP20", code: "bnbbsc" }] },
  { coin: "XRP", networks: [{ label: "XRP", code: "xrp" }] },
];

interface Topup {
  id: string; amount: number; charge: number; method: string; status: string;
  paymentStatus: string | null; payAddress: string | null; payAmount: number | null;
  payCurrency: string | null; hostedUrl?: string | null; createdAt: string;
}

function storedToken(): string | null {
  // Read the Supabase session synchronously from localStorage.
  // getSession() can deadlock on the auth lock (multiple tabs),
  // which left this page on the generating skeleton forever.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
        const v = JSON.parse(localStorage.getItem(k) || "{}");
        if (v?.access_token) return v.access_token as string;
      }
    }
  } catch { /* ignore */ }
  return null;
}

async function authHeaders() {
  const token = storedToken();
  if (token) return { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
  const session = await Promise.race([
    getSession().catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), 3000)),
  ]);
  return { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) };
}

async function fetchTimeout(url: string, init: RequestInit = {}, ms = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); }
  catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The request timed out. Check your connection and try again.");
    }
    throw error;
  }
  finally { clearTimeout(t); }
}

function useCountdown(createdAt?: string) {
  const [left, setLeft] = useState("");
  useEffect(() => {
    if (!createdAt) return;
    const end = new Date(createdAt).getTime() + 60 * 60 * 1000;
    const tick = () => {
      const ms = Math.max(0, end - Date.now());
      const s = Math.floor(ms / 1000);
      setLeft(`${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [createdAt]);
  return left;
}

function CheckoutInner() {
  const { id } = useParams<{ id: string }>();
  const methodParam = useSearchParams().get("method") || "";
  const router = useRouter();
  const toast = useToast();
  const { openAuth } = useAuth();
  const [topup, setTopup] = useState<Topup | null>(() => {
    try {
      const raw = sessionStorage.getItem(`checkout:${id}`);
      return raw ? (JSON.parse(raw) as Topup) : null;
    } catch { return null; }
  });
  const [coin, setCoin] = useState("");
  const [network, setNetwork] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [genError, setGenError] = useState("");
  const [genAttempt, setGenAttempt] = useState(0);
  const [qr, setQr] = useState("");
  const [qrMode, setQrMode] = useState<"address" | "amount">("amount");
  const presetDone = useRef(false);
  const countdown = useCountdown(topup?.createdAt);
  const mmss = countdown ? countdown.slice(3) : "59:59";

  useEffect(() => {
    if (!topup) return;
    try { sessionStorage.setItem(`checkout:${id}`, JSON.stringify(topup)); } catch {}
  }, [topup, id]);

  const load = useCallback(async () => {
    try {
      const res = await fetchTimeout(`/api/payments/nowpayments/status?topupId=${id}`, { headers: await authHeaders() }, 15000);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.topup) {
        setTopup((current) => {
          const incoming = data.topup as Topup;
          if (!current) return incoming;
          return {
            ...incoming,
            // A status refresh must never erase payment details that
            // were already created successfully by the payment endpoint.
            payAddress: incoming.payAddress || current.payAddress,
            payAmount: incoming.payAmount ?? current.payAmount,
            payCurrency: incoming.payCurrency || current.payCurrency,
            method: incoming.method || current.method,
            charge: incoming.charge || current.charge,
          };
        });
        setLoadError("");
        return data.topup as Topup;
      }
      setLoadError(res.status === 401 ? "Please sign in again to view this payment." : data.message || "Could not load this payment.");
    } catch {
      setLoadError("The payment request timed out. Check your connection and try again.");
    }
    return undefined;
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Hard deadline: never show the skeleton for more than 12s.
  useEffect(() => {
    if (topup?.payAddress) return;
    const t = setTimeout(() => {
      setLoadError((e) => e || "This is taking longer than usual. Tap Try again.");
    }, 8000);
    return () => clearTimeout(t);
  }, [topup?.payAddress, genAttempt]);

  // Keep retrying until the topup loads (slow session lookup / network
  // must never leave the generating skeleton spinning forever).
  useEffect(() => {
    if (topup) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [topup, load]);

  // Watchdog: if generation takes too long, surface retry instead of
  // an endless "Generating your payment link".
  useEffect(() => {
    if (!topup || topup.payAddress || genError) return;
    if (topup.method !== "card" && topup.method !== "cashapp") return;
    const t = setTimeout(() => {
      load().then((t2) => {
        if (!t2?.payAddress) setGenError("This is taking longer than usual.");
      });
    }, 20000);
    return () => clearTimeout(t);
  }, [topup, genError, genAttempt, load]);

  // Preselect coin from the balance-page method (card = USDC, CashApp = BTC).
  useEffect(() => {
    if (!topup || presetDone.current) return;
    presetDone.current = true;
    if (topup.payAddress) return;
    if (topup.method === "card") { setCoin("USDC"); setNetwork("usdc"); }
    if (topup.method === "cashapp") { setCoin("BTC"); setNetwork("btc"); }
  }, [topup]);

  // Poll payment status while waiting.
  useEffect(() => {
    if (!topup?.payAddress || topup.status === "completed") return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [topup?.payAddress, topup?.status, load]);

  useEffect(() => {
    if (!topup?.payAddress) { setQr(""); return; }
    const value = qrMode === "amount" && topup.payAmount
      ? `${topup.payAddress}?amount=${topup.payAmount}` : topup.payAddress;
    QRCode.toDataURL(value, { width: 260, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [topup?.payAddress, topup?.payAmount, qrMode]);

  const autoCreatedFor = useRef(-1);
  useEffect(() => {
    if (!topup || topup.payAddress || autoCreatedFor.current === genAttempt) return;
    if (topup.method !== "card" && topup.method !== "cashapp") return;
    autoCreatedFor.current = genAttempt;
    setGenError("");
    (async () => {
      try {
        const res = await fetchTimeout("/api/payments/nowpayments/payment", {
          method: "POST", headers: await authHeaders(),
          body: JSON.stringify({ topupId: id, payCurrency: topup.method === "card" ? "usdc" : "btc" }),
        }, 25000);
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.payment) { await load(); return; }
        // The payment may still have been created server-side; re-check once.
        const t = await load();
        if (!t?.payAddress) setGenError(data.message || "Could not prepare your payment.");
      } catch {
        const t = await load();
        if (!t?.payAddress) setGenError("Preparing your payment timed out.");
      }
    })();
  }, [topup, id, load, genAttempt]);

  const networks = COINS.find((c) => c.coin === coin)?.networks ?? [];
  const payCoin = coin || (topup?.payCurrency ?? "").toUpperCase();
  const waiting = topup && topup.status !== "completed" && !["failed", "expired", "refunded"].includes(topup.status);
  const statusLabel = !topup ? "" : topup.status === "completed" ? "Payment received"
    : topup.paymentStatus === "confirming" || topup.paymentStatus === "sending" ? "Confirming payment"
    : topup.paymentStatus === "partially_paid" ? "Partially paid"
    : ["failed", "expired", "refunded"].includes(topup.status) ? `Payment ${topup.status}`
    : "Waiting for payment";

  async function proceed() {
    if (!network) return;
    setBusy(true);
    setLoadError("");
    setGenError("");
    try {
      const res = await fetchTimeout("/api/payments/nowpayments/payment", {
        method: "POST", headers: await authHeaders(),
        body: JSON.stringify({ topupId: id, payCurrency: network }),
      }, 25000);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.topup) {
        setTopup((current) => current ? {
          ...current,
          ...data.topup,
          payAddress: data.topup.payAddress || current.payAddress,
          payAmount: data.topup.payAmount ?? current.payAmount,
          payCurrency: data.topup.payCurrency || current.payCurrency,
        } : data.topup as Topup);
        return;
      }
      if (res.ok && data.payment?.pay_address) {
        setTopup((current) => current ? {
          ...current,
          payAddress: data.payment.pay_address,
          payAmount: Number(data.payment.pay_amount),
          payCurrency: data.payment.pay_currency,
          paymentStatus: data.payment.payment_status || "waiting",
        } : current);
        return;
      }
      if (res.ok && data.payment) {
        const payment = data.payment as Record<string, unknown>;
        setTopup((current) => current ? {
          ...current,
          payAddress: typeof payment.pay_address === "string" ? payment.pay_address : null,
          payAmount: typeof payment.pay_amount === "number" ? payment.pay_amount : null,
          payCurrency: typeof payment.pay_currency === "string" ? payment.pay_currency : network,
          paymentStatus: typeof payment.payment_status === "string" ? payment.payment_status : "waiting",
        } : current);
        return;
      }
      toast(data.message || "Could not start the payment. Try the hosted checkout below.", "error");
      setGenError(data.message || "Could not prepare this payment.");
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Could not start the payment. Try again or use hosted checkout.";
      toast(message, "error");
      setGenError(message);
    }
    finally { setBusy(false); }
  }

  async function hostedFallback() {
    if (topup?.hostedUrl) { window.location.href = topup.hostedUrl; return; }
    setBusy(true);
    try {
      const res = await fetchTimeout("/api/payments/nowpayments/invoice", {
        method: "POST", headers: await authHeaders(),
        body: JSON.stringify({ hosted: true, topupId: id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) { window.location.href = data.url; return; }
      toast(data.message || "Could not open hosted checkout.", "error");
    } catch { toast("Could not open hosted checkout.", "error"); }
    setBusy(false);
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast("Copied", "success"); }
    catch { toast("Could not copy", "error"); }
  }

  const leftCard = (
    <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-7 lg:px-9 lg:py-9">
      {topup?.payAddress ? (
        <>
          <p className="text-[17px] font-semibold text-app-text">To pay:</p>
          <p className="mt-3 break-all font-mono text-[30px] font-bold leading-tight text-app-text lg:text-[36px]">
            {topup.payAmount} <span className="inline-flex items-center gap-1.5 text-app-muted"><CoinIcon coin={payCoin} size={20} />{payCoin}</span>
          </p>
          <p className="mt-2 font-mono text-sm text-app-muted">Invoice amount: {topup.charge.toFixed(2)} USD</p>
          <div className="mt-7 border-t border-app-border pt-5">
            <p className="text-sm text-app-muted">Network fee</p>
            <p className="mt-1 font-mono text-[15px] text-app-text">Paid by you</p>
          </div>
          <div className="mt-5 border-t border-app-border pt-5">
            <p className="text-sm text-app-muted">Status</p>
            <p className="mt-1.5 flex items-center gap-2 text-[16px] font-semibold text-app-text">
              {waiting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-app-border border-t-app-accentText" aria-hidden />}
              {statusLabel}
            </p>
          </div>
        </>
      ) : (
        <>
          <p className="text-[17px] font-semibold text-app-text">Invoice amount:</p>
          <p className="mt-3 font-mono text-[34px] font-bold leading-tight text-app-text lg:text-[40px]">
            {topup ? topup.charge.toFixed(2) : "—"} <span className="text-app-muted">USD</span>
          </p>
        </>
      )}
      <div className="mt-7 border-t border-app-border pt-5">
        <p className="text-[15px] text-app-muted">Time remaining for payment:</p>
        <div className="mt-1.5 flex items-center justify-between">
          <p className="font-mono text-[17px] font-semibold text-emerald-500">{countdown || "01:00:00"}</p>
          <span className="h-5 w-5 rounded-full border-[3px] border-emerald-500" aria-hidden />
        </div>
      </div>
      {topup?.status === "completed" && (
        <Link href="/profile/balance" className="btn-primary mt-7 w-full !py-3.5 text-center">Back to balance</Link>
      )}
    </section>
  );

  const copyBtn = (text: string, label: string) => (
    <button type="button" onClick={() => copy(text)} aria-label={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-app-surface2 text-app-muted">
      <svg className="h-4.5 w-4.5 h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
        <rect x="9" y="9" width="11" height="11" rx="2" /><path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9" />
      </svg>
    </button>
  );
  const supportBox = (
    <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
      <p className="text-sm text-app-text">
        Message us: <Link href="/chats" className="font-semibold underline">Live chat</Link>
        {" · "}<a href="mailto:support@chaneelswap.vercel.app" className="font-semibold underline">Email</a>
        {" "}— we&apos;re online almost 24/7.
      </p>
      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[13px] font-bold text-white">
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 2.5V11c0 4.6-3 8.1-7 9.5C8 19.1 5 15.6 5 11V5.5L12 3Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 11.5l2.2 2.2L15.5 9.5" />
        </svg>
        We&apos;ve got your payment covered.
      </span>
    </div>
  );

  if ((topup?.method || methodParam) === "card") {
    const cardNeedsSignIn = Boolean(loadError && /sign in|401|authorized|unauth/i.test(loadError));
    return (
      <div className="mx-auto w-full max-w-[640px] px-4 py-8 sm:px-6 lg:py-12">
        {!topup?.payAddress ? (
          <section className="rounded-[20px] border border-app-border bg-app-surface px-6 py-10 text-center" aria-label="Preparing your payment">
            {genError || loadError ? (
              <>
                <p className="text-[17px] font-semibold text-app-text">
                  {cardNeedsSignIn ? "Sign in to continue" : genError || loadError}
                </p>
                {cardNeedsSignIn ? (
                  <button type="button" onClick={() => openAuth("signin")}
                    className="mt-5 w-full rounded-xl bg-[#2952FF] px-6 py-3 text-[15px] font-bold text-white">Sign in</button>
                ) : (
                  <button type="button" onClick={() => { setGenError(""); setLoadError(""); setGenAttempt((n) => n + 1); load(); }}
                    className="mt-5 rounded-xl bg-[#2952FF] px-6 py-3 text-[15px] font-bold text-white">Try again</button>
                )}
                <Link href="/profile/balance" className="mt-4 block text-sm font-semibold text-app-accentText hover:underline">Back to balance</Link>
              </>
            ) : (
              <>
                <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-[3px] border-app-border border-t-[#2952FF]" aria-hidden />
                <p className="mt-5 text-[17px] font-semibold text-app-text">Preparing your payment…</p>
                <p className="mt-1.5 text-sm text-app-muted">This usually takes a few seconds.</p>
              </>
            )}
          </section>
        ) : (
          <>
            <div className="flex gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
              <svg className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 2.5V11c0 4.6-3 8.1-7 9.5C8 19.1 5 15.6 5 11V5.5L12 3Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 11.5l2.2 2.2L15.5 9.5" />
              </svg>
              <p className="text-[15px] leading-relaxed text-app-text">
                Open the link, paste our wallet address into &quot;Your wallet address&quot;, and pay by card. <strong>~2 min.</strong>
              </p>
            </div>

            <section className="mt-5 rounded-[20px] border border-app-border bg-app-surface">
              <h1 className="px-6 py-5 text-[20px] font-bold text-app-text lg:px-8">How to pay</h1>
              <div className="border-t border-app-border px-6 py-6 lg:px-8">
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#2952FF] text-sm font-bold text-app-accentText">1</span>
                    <span className="mt-1 w-px flex-1 bg-app-border" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1 pb-7">
                    <p className="text-[16px] font-semibold text-app-text">Copy this address</p>
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-app-border px-4 py-3">
                      <p className="min-w-0 flex-1 truncate font-mono text-sm text-app-text">{topup.payAddress}</p>
                      {copyBtn(topup.payAddress, "Copy wallet address")}
                    </div>
                    <p className="mt-2 text-sm text-app-muted">Amount: {topup.payAmount} USDC · Invoice {topup.charge.toFixed(2)} USD · {statusLabel}</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#2952FF] text-sm font-bold text-app-accentText">2</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold text-app-text">Open payment link and paste address in &quot;Your wallet address&quot;</p>
                    <button type="button" onClick={hostedFallback} disabled={busy}
                      className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2952FF] py-4 text-[16px] font-bold text-white disabled:opacity-60">
                      {busy ? "Please wait…" : "Open payment & pay by card"}
                      <svg className="h-4.5 w-4.5 h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6v6M20 4L10 14M18 13v6a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h6" />
                      </svg>
                    </button>
                    <div className="mt-5 rounded-2xl border border-app-border px-5 py-5">
                      <p className="text-[15px] text-app-muted">Recipient → tap <strong className="text-app-text">Myself</strong></p>
                      <p className="mt-3 text-[15px] text-app-muted">Wallet → choose &quot;screenshot&quot; and upload this image</p>
                      <button type="button"
                        onClick={() => {
                          const c = document.createElement("canvas"); c.width = 900; c.height = 300;
                          const x = c.getContext("2d")!; x.fillStyle = "#0B1323"; x.fillRect(0, 0, 900, 300);
                          x.fillStyle = "#fff"; x.font = "bold 34px sans-serif"; x.fillText("ChaneelSwap wallet address", 40, 80);
                          x.font = "26px monospace"; x.fillText(topup.payAddress!.slice(0, 42), 40, 150);
                          x.fillText(topup.payAddress!.slice(42), 40, 195);
                          x.font = "26px sans-serif"; x.fillText(`${topup.payAmount} USDC`, 40, 255);
                          const a = document.createElement("a"); a.href = c.toDataURL("image/png");
                          a.download = "chaneelswap-wallet.png"; a.click();
                        }}
                        className="mt-4 rounded-xl border-2 border-[#2952FF] px-5 py-2.5 text-[15px] font-bold text-app-accentText">
                        Download screenshot
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            {supportBox}
            {topup.status === "completed" && (
              <Link href="/profile/balance" className="btn-primary mt-5 block w-full !py-3.5 text-center">Payment received — back to balance</Link>
            )}
          </>
        )}
      </div>
    );
  }

  if ((topup?.method || methodParam) === "cashapp") {
    if (!topup) return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-8 sm:px-6 lg:py-10" aria-label="Loading payment">
        <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-7">
          <div className="h-11 w-11 animate-pulse rounded-[11px] bg-app-surface2" />
          <div className="mx-auto mt-7 h-9 w-40 animate-pulse rounded-full bg-app-surface2" />
          <div className="mt-6 h-[52px] animate-pulse rounded-xl bg-app-surface2" />
          <div className="mt-4 h-[52px] animate-pulse rounded-xl bg-app-surface2" />
          <p className="mt-7 text-center text-[15px] font-semibold text-app-text">{loadError || "Loading your payment…"}</p>
        </section>
      </div>
    );
    const steps = [
      <>Buy BTC in CashApp</>,
      <>Tap <strong>Send BTC</strong></>,
      <>Enter amount — send exactly {topup.payAmount ?? "…"} BTC</>,
      <>Enter the BTC address shown above</>,
      <>Confirm and send</>,
    ];
    return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-8 sm:px-6 lg:py-10">
        <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-7 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[11px] bg-[#00D632] text-[24px] font-extrabold text-white">$</span>
            <div>
              <h1 className="text-[18px] font-bold leading-tight text-app-text">Pay with Bitcoin</h1>
              <p className="text-sm text-app-muted">via CashApp</p>
            </div>
          </div>
          <p className="mt-7 text-center text-sm text-app-muted">Order total (for reference)</p>
          <p className="mt-1 text-center text-[36px] font-extrabold leading-tight text-app-text">${topup.charge.toFixed(2)}</p>
          <p className="mt-1 text-center text-sm text-app-muted">Don&apos;t send USD — pay in BTC below</p>
          <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-app-surface2 py-3 text-[15px] text-app-text">
            <svg className="h-4.5 w-4.5 h-[18px] w-[18px] text-app-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 7v5l3 2" />
            </svg>
            Invoice expires in <strong className="font-mono">{mmss}</strong>
          </div>

          <p className="mt-6 text-sm text-app-muted">Amount to send</p>
          <div className="mt-2 flex items-center gap-3 rounded-xl border border-app-border px-4 py-3.5">
            <p className="min-w-0 flex-1 truncate font-mono text-[16px] font-semibold text-app-text">{topup.payAmount ?? "—"}</p>
            <span className="text-sm text-app-muted">BTC</span>
            {topup.payAmount != null && copyBtn(String(topup.payAmount), "Copy amount")}
          </div>
          <p className="mt-5 text-sm text-app-muted">BTC address</p>
          <div className="mt-2 flex items-center gap-3 rounded-xl border border-app-border px-4 py-3.5">
            <p className="min-w-0 flex-1 truncate font-mono text-sm text-app-text">{topup.payAddress ?? "—"}</p>
            {topup.payAddress && copyBtn(topup.payAddress, "Copy BTC address")}
          </div>
          {!topup.payAddress && !genError && (
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-app-text">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-app-border border-t-[#2952FF]" aria-hidden />
              Preparing your BTC payment…
            </p>
          )}
          {topup.payAddress && <p className="mt-3 text-sm font-semibold text-app-text">{statusLabel}</p>}
          {genError && !topup.payAddress && (
            <div className="mt-3 text-center">
              <p className="text-sm font-semibold text-app-text">{genError}</p>
              <button type="button" onClick={() => setGenAttempt((n) => n + 1)}
                className="mt-3 rounded-xl bg-[#2952FF] px-6 py-3 text-[15px] font-bold text-white">Try again</button>
            </div>
          )}

          <h2 className="mt-7 text-[16px] font-bold text-app-text">How to pay</h2>
          <ol className="mt-3.5 space-y-3.5">
            {steps.map((step, i) => (
              <li key={i} className="flex items-center gap-3.5 text-[15px] text-app-text">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-app-surface2 text-[13px] font-bold">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <a href="https://cash.app/help" target="_blank" rel="noreferrer"
            className="mt-5 flex items-center justify-center gap-2 text-[15px] font-semibold text-app-accentText hover:underline">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9" /><path strokeLinejoin="round" d="M10 8.5l5 3.5-5 3.5z" />
            </svg>
            Watch the video guide
          </a>
          <a href="https://cash.app/" target="_blank" rel="noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-app-text py-4 text-[16px] font-bold text-app-surface">
            Open CashApp
            <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6v6M20 4L10 14M18 13v6a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h6" />
            </svg>
          </a>

          <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
            <p className="text-sm leading-relaxed text-app-text">
              Paid a bit more or less? <strong>Auto-credited.</strong> Wrong network by mistake? <strong>We&apos;ll recover it quick.</strong>
            </p>
            <p className="mt-3 text-sm text-app-text">
              Message us: <Link href="/chats" className="font-semibold underline">Live chat</Link>
              {" · "}<a href="mailto:support@chaneelswap.vercel.app" className="font-semibold underline">Email</a>
              {" "}— we&apos;re online almost 24/7.
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[13px] font-bold text-white">
              We&apos;ve got your payment covered.
            </span>
          </div>
          {topup.status === "completed" && (
            <Link href="/profile/balance" className="btn-primary mt-5 block w-full !py-3.5 text-center">Payment received — back to balance</Link>
          )}
        </section>
      </div>
    );
  }

  if (!topup && !loadError) {
    return (
      <div className="mx-auto w-full max-w-[640px] px-4 py-12 text-center sm:px-6" aria-label="Loading payment">
        <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-10">
          <div className="mx-auto h-9 w-44 animate-pulse rounded-full bg-app-surface2" />
          <div className="mt-6 h-[52px] animate-pulse rounded-xl bg-app-surface2" />
          <div className="mt-4 h-[52px] animate-pulse rounded-xl bg-app-surface2" />
          <p className="mt-7 text-[15px] font-semibold text-app-text">Loading your payment…</p>
        </section>
      </div>
    );
  }
  if (!topup && loadError) {
    const needsSignIn = /sign in|401|authorized|unauth/i.test(loadError);
    return (
      <div className="mx-auto w-full max-w-[520px] px-4 py-12 text-center sm:px-6">
        <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-10">
          <h1 className="text-[20px] font-bold text-app-text">
            {needsSignIn ? "Sign in to continue" : "Payment could not be loaded"}
          </h1>
          <p className="mt-2.5 text-[15px] text-app-muted">
            {needsSignIn
              ? "This checkout belongs to your account. Sign in to securely view and complete the payment."
              : loadError}
          </p>
          {needsSignIn ? (
            <button type="button" onClick={() => openAuth("signin")}
              className="mt-6 w-full rounded-xl bg-[#2952FF] px-6 py-3 text-[15px] font-bold text-white">Sign in</button>
          ) : (
            <button type="button" onClick={() => { setLoadError(""); load(); }}
              className="mt-6 rounded-xl bg-[#2952FF] px-6 py-3 text-[15px] font-bold text-white">Try again</button>
          )}
          <Link href="/profile/balance" className="mt-4 block text-sm font-semibold text-app-accentText hover:underline">Back to balance</Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:py-10">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => router.push("/profile/balance")}
          className="flex items-center gap-2 text-[16px] font-semibold text-app-text">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </svg>
          Back to store
        </button>
        <div className="flex items-center gap-5 text-[15px] font-semibold text-app-text">
          <Link href="/chats" className="flex items-center gap-1.5">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 11v5m0-8.5v.5" />
            </svg>
            Support
          </Link>
          <span>EN</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {leftCard}

        {!topup?.payAddress ? (
          <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-7 lg:px-9 lg:py-9">
            <h1 className="text-[22px] font-bold text-app-text">Choose a payment method</h1>
            <p className="mt-2.5 text-[15px] text-app-muted">
              Select the cryptocurrency and network you want to send the payment in.
            </p>
            <label htmlFor="coin" className="mt-7 block text-[15px] font-semibold text-app-text">Coin</label>
            <ThemedSelect id="coin" className="input mt-2.5 !rounded-xl !py-3.5" value={coin}
              onChange={(e) => {
                const c = COINS.find((x) => x.coin === e.target.value);
                setCoin(e.target.value);
                setNetwork(c && c.networks.length === 1 ? c.networks[0].code : "");
              }}>
              <option value="">Select coin</option>
              {COINS.map((c) => <option key={c.coin} value={c.coin}>{c.coin}</option>)}
            </ThemedSelect>
            <label htmlFor="network" className={`mt-6 block text-[15px] font-semibold ${coin ? "text-app-text" : "text-app-muted"}`}>Network</label>
            <ThemedSelect id="network" className="input mt-2.5 !rounded-xl !py-3.5" value={network}
              onChange={(e) => setNetwork(e.target.value)} disabled={!coin}>
              <option value="">Select network</option>
              {networks.map((n) => <option key={n.code} value={n.code}>{n.label}</option>)}
            </ThemedSelect>
            <button type="button" onClick={proceed} disabled={!network || busy}
              className="mt-7 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#2952FF] py-4 text-[16px] font-bold text-white transition disabled:bg-app-surface2 disabled:text-app-muted">
              {busy ? "Please wait…" : "Proceed to payment"}
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
            {genError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-[#3A1A1A] dark:text-[#FF8A80]">
                {genError}
              </div>
            )}
            <button type="button" onClick={hostedFallback} disabled={busy}
              className="mt-4 w-full text-center text-sm font-semibold text-app-accentText hover:underline">
              Or pay via hosted checkout
            </button>
          </section>
        ) : (
          <section className="rounded-[24px] border border-app-border bg-app-surface px-6 py-7 lg:px-9 lg:py-8">
            <div className="mx-auto flex w-fit rounded-full bg-app-surface2 p-1">
              {(["address", "amount"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setQrMode(m)} aria-pressed={qrMode === m}
                  className={`rounded-full px-5 py-2 text-[15px] font-semibold transition ${qrMode === m ? "bg-app-surface text-app-text shadow" : "text-app-muted"}`}>
                  {m === "address" ? "Address" : "With amount"}
                </button>
              ))}
            </div>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="Payment QR code" className="mx-auto mt-6 h-[220px] w-[220px] rounded-2xl bg-white p-2" />
            )}
            <div className="mt-5 flex justify-center gap-3">
              <button type="button" onClick={() => copy(topup.payAddress!)} aria-label="Copy wallet address"
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2952FF] text-white">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                  <rect x="9" y="9" width="11" height="11" rx="2" /><path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9" />
                </svg>
              </button>
              <button type="button" aria-label="Share payment details"
                onClick={() => copy(`${topup.payAmount} ${payCoin} to ${topup.payAddress}`)}
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-app-surface2 text-app-text">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                  <circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" />
                  <path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" />
                </svg>
              </button>
            </div>

            <div className="mt-7 rounded-2xl bg-app-surface2 px-5 py-5">
              <p className="text-sm text-app-muted">Coin and network</p>
              <p className="mt-1.5 text-[17px] font-bold text-app-text"><span className="inline-flex items-center gap-2"><CoinIcon coin={payCoin} size={20} />{payCoin}</span> · {networks.find((n) => n.code === network)?.label || payCoin}</p>
              <div className="mt-4 border-t border-app-border pt-4">
                <p className="text-sm text-app-muted">Wallet address</p>
                <div className="mt-1.5 flex items-start gap-3">
                  <p className="min-w-0 flex-1 break-all font-mono text-[15px] font-semibold text-app-text">{topup.payAddress}</p>
                  <button type="button" onClick={() => copy(topup.payAddress!)} aria-label="Copy wallet address" className="shrink-0 text-app-muted">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                      <rect x="9" y="9" width="11" height="11" rx="2" /><path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9" />
                    </svg>
                  </button>
                </div>
              </div>
              <div className="mt-4 border-t border-app-border pt-4">
                <p className="text-sm text-app-muted">Transfer amount</p>
                <div className="mt-1.5 flex items-center gap-3">
                  <p className="flex-1 font-mono text-[17px] font-bold text-app-text">{topup.payAmount} {payCoin}</p>
                  <button type="button" onClick={() => copy(String(topup.payAmount))} aria-label="Copy transfer amount" className="shrink-0 text-app-muted">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
                      <rect x="9" y="9" width="11" height="11" rx="2" /><path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-4 text-sm text-app-muted">
              <span className="h-px flex-1 bg-app-border" />Or select other method<span className="h-px flex-1 bg-app-border" />
            </div>
            <button type="button" disabled={busy}
              onClick={() => setTopup({ ...topup, payAddress: null, payAmount: null })}
              className="mt-4 flex w-full items-center justify-between rounded-2xl bg-app-surface2 px-5 py-4 text-left">
              <span>
                <span className="block text-[16px] font-bold text-app-text">Choose another coin</span>
                <span className="mt-0.5 block text-sm text-app-muted">Pay with a different cryptocurrency or network</span>
              </span>
              <svg className="h-5 w-5 shrink-0 text-app-muted" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button type="button" onClick={hostedFallback} disabled={busy}
              className="mt-4 w-full text-center text-sm font-semibold text-app-accentText hover:underline">
              Or pay via hosted checkout
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutInner />
    </Suspense>
  );
}
