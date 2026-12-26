// POST /api/payments/stripe/webhook — Stripe events, signature
// verified over the raw body. checkout.session.completed /
// async_payment_succeeded credit the wallet (idempotent via
// payment_events + ledger keys). Point the Stripe webhook at
// this URL with STRIPE_WEBHOOK_SECRET set.
import { NextResponse } from "next/server";
import { creditTopup, round2 } from "@/lib/server/escrow";
import { isStripeWebhookConfigured, jsonError, notConfigured, serviceClient } from "@/lib/server/env";
import { markPaymentEvent, recordPaymentEvent, verifyStripeSignature } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isStripeWebhookConfigured()) return notConfigured();
  const rawBody = await req.text();
  if (!verifyStripeSignature(rawBody, req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET!)) {
    return jsonError("invalid_signature", 400);
  }
  try {
    const event = JSON.parse(rawBody);
    const db = serviceClient();
    const fresh = await recordPaymentEvent(db, "stripe", String(event.id), String(event.type || ""), event);
    if (!fresh) return NextResponse.json({ received: true, duplicate: true });

    const session = event?.data?.object || {};
    const isPaidSession =
      (event.type === "checkout.session.completed" && session.payment_status === "paid") ||
      event.type === "checkout.session.async_payment_succeeded";
    if (!isPaidSession) {
      await markPaymentEvent(db, "stripe", String(event.id), "ignored");
      return NextResponse.json({ received: true, ignored: true });
    }

    const topupId = session.metadata?.topup_id || session.client_reference_id;
    if (!topupId) {
      await markPaymentEvent(db, "stripe", String(event.id), "ignored");
      return NextResponse.json({ received: true, ignored: true });
    }
    const amount = round2(Number(session.amount_total || 0) / 100);
    const result = await creditTopup(db, String(topupId), amount);
    await markPaymentEvent(db, "stripe", String(event.id), "processed");
    return NextResponse.json({ received: true, ...result });
  } catch (e) {
    return handleError(e); // 5xx → Stripe retries; processing is idempotent
  }
}
