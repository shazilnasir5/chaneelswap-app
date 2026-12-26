// Payment provider helpers (Phase 2 Stage B) — SERVER ONLY.
// No provider SDKs: Stripe via its REST API + manual webhook
// signature verification, NOWPayments via REST + IPN HMAC.
// Both credit the wallet through escrow.creditTopup(), whose
// ledger idempotency keys make webhook retries safe; raw
// events are stored in payment_events first (unique per
// provider event) for audit + dedupe.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EscrowError, round2 } from "./escrow";

/** Insert the raw webhook; returns false when it is a retry of a known event. */
export async function recordPaymentEvent(
  db: SupabaseClient, provider: "stripe" | "nowpayments",
  eventId: string, eventType: string, payload: unknown
): Promise<boolean> {
  const { error } = await db.from("payment_events").insert({
    provider, event_id: eventId, event_type: eventType, payload: payload as object,
  });
  if (!error) return true;
  if (error.code === "23505") return false; // unique (provider, event_id)
  throw new EscrowError("payment_event_failed", 500, error.message);
}

export async function markPaymentEvent(
  db: SupabaseClient, provider: string, eventId: string,
  status: "processed" | "ignored" | "failed"
): Promise<void> {
  await db.from("payment_events")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("provider", provider).eq("event_id", eventId);
}

/** Create the pending topup row a checkout/invoice will settle. */
export async function createTopup(
  db: SupabaseClient, userId: string, provider: "stripe" | "nowpayments", amount: number,
  metadata: Record<string, unknown> = {}
): Promise<string> {
  const { data, error } = await db.from("topups").insert({
    user_id: userId, provider, amount: round2(amount), status: "pending", metadata,
  }).select("id").single();
  if (error || !data) throw new EscrowError("topup_create_failed", 500, error?.message);
  return data.id as string;
}

export function validTopupAmount(amount: unknown): number {
  const n = typeof amount === "number" ? round2(amount) : NaN;
  if (!Number.isFinite(n) || n < 5 || n > 100000) {
    throw new EscrowError("invalid_amount", 400, "Top-up amount must be between $5 and $100,000.");
  }
  return n;
}

// ------------------------------------------------------------
// Stripe (Checkout Sessions, REST — no SDK dependency)
// ------------------------------------------------------------
/** Verify a Stripe-Signature header (t=…,v1=…) over the raw body. */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    })
  );
  const timestamp = Number(parts.t);
  if (!timestamp || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - timestamp) > 300) return false; // 5-min tolerance
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function stripeCreateCheckoutSession(args: {
  secretKey: string;
  amountUsd: number;
  topupId: string;
  userId: string;
  email: string;
  origin: string;
}): Promise<{ id: string; url: string }> {
  const form = new URLSearchParams({
    mode: "payment",
    success_url: `${args.origin}/profile/balance?topup=success`,
    cancel_url: `${args.origin}/profile/balance?topup=cancelled`,
    client_reference_id: args.topupId,
    customer_email: args.email,
    "metadata[topup_id]": args.topupId,
    "metadata[user_id]": args.userId,
    "payment_intent_data[metadata][topup_id]": args.topupId,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(Math.round(args.amountUsd * 100)),
    "line_items[0][price_data][product_data][name]": "ChaneelSwap balance top-up",
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `topup-${args.topupId}`,
    },
    body: form.toString(),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id || !data.url) {
    throw new EscrowError("stripe_checkout_failed", 502, data?.error?.message || "Stripe checkout failed.");
  }
  return { id: data.id, url: data.url };
}

// ------------------------------------------------------------
// NOWPayments (invoices + IPN)
// ------------------------------------------------------------
/** NOWPayments signs the IPN JSON with keys sorted alphabetically (recursive), HMAC-SHA512 hex. */
export function verifyNowPaymentsSignature(payload: unknown, header: string | null, secret: string): boolean {
  if (!header) return false;
  const sort = (v: any): any => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === "object") {
      return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]));
    }
    return v;
  };
  const expected = createHmac("sha512", secret).update(JSON.stringify(sort(payload))).digest("hex");
  const a = Buffer.from(expected.toLowerCase());
  const b = Buffer.from(header.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function nowPaymentsCreateInvoice(args: {
  apiKey: string;
  amountUsd: number;
  topupId: string;
  origin: string;
}): Promise<{ id: string; invoiceUrl: string }> {
  const res = await fetch("https://api.nowpayments.io/v1/invoice", {
    method: "POST",
    headers: { "x-api-key": args.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      price_amount: args.amountUsd,
      price_currency: "usd",
      order_id: args.topupId,
      order_description: "ChaneelSwap balance top-up",
      ipn_callback_url: `${args.origin}/api/payments/nowpayments/webhook`,
      success_url: `${args.origin}/profile/balance?topup=success`,
      cancel_url: `${args.origin}/profile/balance?topup=cancelled`,
      is_fee_paid_by_user: false,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id || !data.invoice_url) {
    throw new EscrowError("nowpayments_invoice_failed", 502, data?.message || "NOWPayments invoice failed.");
  }
  return { id: String(data.id), invoiceUrl: data.invoice_url };
}

export interface NowPayment {
  payment_id: string;
  payment_status: string;
  pay_address: string;
  pay_amount: number;
  pay_currency: string;
  price_amount: number;
  price_currency: string;
  order_id: string;
  created_at?: string;
  expiration_estimate_date?: string;
}

/** Direct payment (own checkout page): returns pay address + amount. */
export async function nowPaymentsCreatePayment(args: {
  apiKey: string;
  amountUsd: number;
  payCurrency: string;
  topupId: string;
  origin: string;
}): Promise<NowPayment> {
  const res = await fetch("https://api.nowpayments.io/v1/payment", {
    method: "POST",
    headers: { "x-api-key": args.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      price_amount: args.amountUsd,
      price_currency: "usd",
      pay_currency: args.payCurrency,
      order_id: args.topupId,
      order_description: "ChaneelSwap balance top-up",
      ipn_callback_url: `${args.origin}/api/payments/nowpayments/webhook`,
      is_fee_paid_by_user: false,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.payment_id || !data.pay_address) {
    throw new EscrowError("nowpayments_payment_failed", 502, data?.message || "NOWPayments payment failed.");
  }
  return data as NowPayment;
}

export async function nowPaymentsGetPayment(apiKey: string, paymentId: string): Promise<NowPayment | null> {
  let res: Response;
  try {
    res = await fetch(`https://api.nowpayments.io/v1/payment/${encodeURIComponent(paymentId)}`, {
      headers: { "x-api-key": apiKey },
      signal: AbortSignal.timeout(6000),
    });
  } catch { return null; }
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.payment_id ? (data as NowPayment) : null;
}
