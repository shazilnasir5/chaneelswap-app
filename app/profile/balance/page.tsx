"use client";

import { useEffect, useState } from "react";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell } from "@/components/ProfileMenuRow";
import { useToast } from "@/components/Toast";
import { getSession } from "@/lib/auth";
import { useStore } from "@/lib/store";
import ThemedSelect from "@/components/ThemedSelect";

const WITHDRAW_NETWORKS = [
  { label: "USDT · TRON (TRC20)", code: "usdttrc20", fee: 1.6 },
  { label: "USDT · ETHEREUM (ERC20)", code: "usdterc20", fee: 1.0 },
  { label: "USDT · BSC (BEP20)", code: "usdtbsc", fee: 1.0 },
  { label: "USDT · POLYGON", code: "usdtmatic", fee: 1.0 },
  { label: "USDT · ARBITRUM", code: "usdtarb", fee: 1.0 },
  { label: "USDT · OPTIMISM", code: "usdtop", fee: 1.0 },
  { label: "USDT · SOLANA", code: "usdtsol", fee: 1.0 },
  { label: "USDT · AVALANCHE C-CHAIN", code: "usdtavaxc", fee: 1.0 },
];
const CARD_WITHDRAW_NETWORKS = WITHDRAW_NETWORKS.filter((n) => ["usdttrc20", "usdterc20"].includes(n.code));

const METHODS = [
  { id: "card", title: "Crypto via Card / Apple Pay / GPay", sub: "USDC · ~2 min · no crypto knowledge needed", fee: "+6%", icon: "card" },
  { id: "crypto", title: "Crypto", sub: "Pay from any crypto wallet", fee: "+1%", icon: "btc" },
  { id: "cashapp", title: "CashApp", sub: "via BTC", fee: "+1%", icon: "cash" },
] as const;

function MethodIcon({ kind }: { kind: string }) {
  if (kind === "card")
    return (
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[#4D8DFF]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19" />
      </svg>
    );
  if (kind === "btc")
    return <span className="w-6 shrink-0 text-center text-[22px] font-bold leading-none text-[#F7931A]">₿</span>;
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#00D632] text-[20px] font-extrabold text-white">$</span>
  );
}

export default function BalancePage() {
  const { user, ready } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [method, setMethod] = useState<string>("card");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<"main" | "card">("main");
  const [network, setNetwork] = useState("usdttrc20");
  const [wallet, setWallet] = useState("");
  const enteredAmount = Number(amount);
  const feePercent = method === "card" ? 0.06 : 0.01;
  const chargeAmount = Number.isFinite(enteredAmount) && enteredAmount > 0
    ? Math.round(enteredAmount * (1 + feePercent) * 100) / 100
    : 0;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("topup") === "success") {
      toast("Payment completed. Your balance will update shortly.", "success");
      window.history.replaceState({}, "", "/profile/balance");
    } else if (params.get("topup") === "cancelled") {
      toast("Payment cancelled. No funds were added.", "error");
      window.history.replaceState({}, "", "/profile/balance");
    }
  }, [toast]);

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to view your balance." />;

  const bal = `$${user.balance.toFixed(2)}`;

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    const value = Math.round(Number(amount));
    if (!Number.isFinite(value) || value < 10) {
      toast("Minimum $10", "error");
      return;
    }
    setBusy(true);
    try {
      const session = await getSession();
      const headers = { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) };
      if (tab === "deposit") {
        // All methods (incl. Crypto via Card/Apple Pay/GPay) go through
        // NOWPayments — Stripe is not available for this account/country.
        const res = await fetch("/api/payments/nowpayments/invoice", { signal: AbortSignal.timeout(30000),
          method: "POST", headers, body: JSON.stringify({ amount: value, method }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) {
          if (data.topup) {
            try { sessionStorage.setItem(`checkout:${data.topupId}`, JSON.stringify(data.topup)); } catch { /* ignore */ }
          }
          window.location.href = `${data.url}?method=${method}`; return;
        }
        toast(data.error === "not_configured" ? "Payments are not configured yet. Please contact support." : data.message || "Could not start the payment. Please try again.", "error");
      } else {
        if (wallet.trim().length < 10) { toast("Enter your USDT wallet address", "error"); setBusy(false); return; }
        const res = await fetch("/api/withdrawals", { signal: AbortSignal.timeout(20000),
          method: "POST", headers,
          body: JSON.stringify({ method: "crypto", amount: value, destination: wallet.trim(), cryptoCurrency: network }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) toast(source === "card" ? "Withdrawal requested — arrives in 2–3 days" : "Withdrawal requested — arrives in ~5 minutes", "success");
        else toast(data.error === "not_configured" ? "Payments are not configured yet. Please contact support." : data.message || "Could not request the withdrawal.", "error");
      }
    } catch {
      toast("Could not start the payment. Please try again.", "error");
    }
    setBusy(false);
  }

  return (
    <ProfileSubShell title="My Balance">
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setSource("main")} aria-pressed={source === "main"} className={`rounded-2xl border-2 px-4 py-3.5 text-left ${source === "main" ? "border-[var(--selected-border)] bg-[var(--selected-bg)]" : "border-app-border"}`}>
          <p className="text-[13px] font-semibold text-[var(--selected-text)]">Balance</p>
          <p className="mt-0.5 text-[22px] font-extrabold text-app-text">{bal}</p>
        </button>
        <button type="button" onClick={() => { setSource("card"); if (!CARD_WITHDRAW_NETWORKS.some((n) => n.code === network)) setNetwork("usdttrc20"); }} aria-pressed={source === "card"} className={`rounded-2xl border-2 px-4 py-3.5 text-left ${source === "card" ? "border-[var(--selected-border)] bg-[var(--selected-bg)]" : "border-app-border"}`}>
          <p className="text-[13px] font-semibold text-app-text">Card Payments Balance</p>
          <p className="mt-0.5 text-[22px] font-extrabold text-app-text">$0.00</p>
        </button>
      </div>

      <div>
        <p className="text-[15px] text-app-muted">Balance</p>
        <p className="mt-1 text-[40px] font-extrabold leading-none tracking-tight text-app-text">{bal}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setTab("deposit")}
          className={`rounded-xl py-3.5 text-[15px] font-bold ${tab === "deposit" ? "bg-[var(--selected-toggle-bg)] text-[var(--selected-text)]" : "bg-black/5 dark:bg-white/10 text-app-text"}`}>
          ↓&nbsp;&nbsp;Deposit
        </button>
        <button type="button" onClick={() => setTab("withdraw")}
          className={`rounded-xl py-3.5 text-[15px] font-bold ${tab === "withdraw" ? "bg-[var(--selected-toggle-bg)] text-[var(--selected-text)]" : "bg-black/5 dark:bg-white/10 text-app-text"}`}>
          ↑&nbsp;&nbsp;Withdraw
        </button>
      </div>

      <form onSubmit={confirm} className="space-y-3">
        {tab === "withdraw" ? (
          <>
            <h2 className="text-[17px] font-bold text-app-text">Withdraw USDT</h2>
            <p className="text-[13px] text-app-muted">
              {source === "card"
                ? "From Card Payments Balance · arrives in 2–3 days (4 days for amounts over $3,000)"
                : "From main balance · arrives in ~5 minutes"}
            </p>
            <label htmlFor="wd-network" className="label">Network</label>
            <ThemedSelect id="wd-network" className="input !rounded-xl !py-3.5" value={network} onChange={(e) => setNetwork(e.target.value)}>
              {(source === "card" ? CARD_WITHDRAW_NETWORKS : WITHDRAW_NETWORKS).map((n) => (
                <option key={n.code} value={n.code}>{n.label} — commission ${n.fee.toFixed(2)}</option>
              ))}
            </ThemedSelect>
            <label htmlFor="wd-wallet" className="label">Wallet address</label>
            <input id="wd-wallet" type="text" placeholder="Your USDT wallet address" className="input !rounded-xl !py-3.5" value={wallet} onChange={(e) => setWallet(e.target.value)} aria-label="USDT wallet address" />
          </>
        ) : (
          <>
        <h2 className="text-[17px] font-bold text-app-text">Payment method</h2>
        {METHODS.map((m) => (
          <button key={m.id} type="button" onClick={() => setMethod(m.id)} aria-pressed={method === m.id}
            className={`flex w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-4 text-left ${method === m.id ? "border-[var(--selected-border)] bg-[var(--selected-bg)]" : "border-app-border"}`}>
            <MethodIcon kind={m.icon} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold text-app-text">{m.title}</span>
              <span className="mt-0.5 block text-[13px] text-app-muted">{m.sub}</span>
            </span>
            <span className="shrink-0 rounded-full bg-[#FFF1D6] px-2.5 py-1 text-[13px] font-bold text-[#E8930C] dark:bg-[#3A2A08] dark:text-[#F5A623]">{m.fee}</span>
          </button>
        ))}
        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          {[25, 50, 100, 250].map((quickAmount) => (
            <button
              key={quickAmount}
              type="button"
              onClick={() => setAmount(String(quickAmount))}
              className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                Number(amount) === quickAmount
                  ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)]"
                  : "border-app-border text-app-text hover:border-[var(--selected-border)]"
              }`}
            >
              ${quickAmount}
            </button>
          ))}
        </div>
          </>
        )}

        <h2 className="pt-2 text-[17px] font-bold text-app-text">Amount</h2>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-semibold text-app-text">$</span>
          <input type="number" min={10} step={1} inputMode="numeric" placeholder="Enter amount"
            className="input !rounded-xl !py-3.5 !pl-10" value={amount}
            onChange={(e) => setAmount(e.target.value)} aria-label="Amount in USD" />
        </div>
        {tab === "deposit" && chargeAmount > 0 ? (
          <div className="rounded-xl border border-app-border bg-app-surface2 px-4 py-3 text-[13px]">
            <div className="flex justify-between gap-3 text-app-muted">
              <span>Balance to receive</span>
              <strong className="text-app-text">${enteredAmount.toFixed(2)}</strong>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 text-app-muted">
              <span>Processing fee</span>
              <strong className="text-app-text">${(chargeAmount - enteredAmount).toFixed(2)}</strong>
            </div>
            <div className="mt-2 flex justify-between border-t border-app-border pt-2">
              <strong className="text-app-text">Total to pay</strong>
              <strong className="text-[15px] text-app-accentText">${chargeAmount.toFixed(2)}</strong>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-app-muted">Minimum $10</p>
        )}
        <button type="submit" disabled={busy}
          className="w-full rounded-xl border-2 border-[var(--selected-border)] py-3.5 text-[15px] font-bold text-[var(--selected-text)] disabled:opacity-60">
          {busy ? "Please wait…" : tab === "withdraw" ? "Confirm Withdrawal" : "Confirm the Payment"}
        </button>
      </form>

      <section className="rounded-2xl border border-app-border px-5 py-5">
        <h2 className="text-[19px] font-bold text-app-text">Transactions history</h2>
        <p className="mt-4 text-[15px] text-app-muted">No transactions yet</p>
      </section>
    </ProfileSubShell>
  );
}
