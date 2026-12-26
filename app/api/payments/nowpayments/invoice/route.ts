// POST /api/payments/nowpayments/invoice — starts a top-up.
// Body: { amount, method? } creates the topup and returns our own
// checkout page URL. Body: { hosted: true, topupId } is the hosted
// NOWPayments invoice fallback. Card method adds +6% on top.
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { isNowPaymentsConfigured, jsonError, notConfigured, serviceClient, siteOrigin } from "@/lib/server/env";
import { createTopup, nowPaymentsCreateInvoice, nowPaymentsCreatePayment, validTopupAmount } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isNowPaymentsConfigured()) return notConfigured();
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const body = await readJson(req);

    if (body?.hosted && typeof body.topupId === "string") {
      const { data: topup } = await db.from("topups").select("*").eq("id", body.topupId).maybeSingle();
      if (!topup || topup.user_id !== user.id) return jsonError("topup_not_found", 404);
      const charge = Number(topup.metadata?.charge) || Number(topup.amount);
      const invoice = await nowPaymentsCreateInvoice({
        apiKey: process.env.NOWPAYMENTS_API_KEY!,
        amountUsd: charge,
        topupId: topup.id,
        origin: siteOrigin(req),
      });
      await db.from("topups").update({ checkout_url: invoice.invoiceUrl, ...(topup.provider_ref ? {} : { provider_ref: invoice.id }) }).eq("id", topup.id);
      return NextResponse.json({ url: invoice.invoiceUrl, topupId: topup.id });
    }

    const amount = validTopupAmount(body?.amount);
    const method = typeof body?.method === "string" ? body.method : "crypto";
    const charge = method === "card" ? Math.round(amount * 1.06 * 100) / 100 : Math.round(amount * 1.01 * 100) / 100;
    const topupId = await createTopup(db, user.id, "nowpayments", amount, { method, charge });
    // One server round-trip: for card/cashapp create the direct payment
    // AND the hosted invoice in parallel, so the checkout page renders
    // address + pay-by-card link immediately (no generating screen,
    // no second click-time fetch).
    let topup: Record<string, unknown> | null = null;
    if (method === "card" || method === "cashapp") {
      const origin = siteOrigin(req);
      const [payment, invoice] = await Promise.all([
        nowPaymentsCreatePayment({ apiKey: process.env.NOWPAYMENTS_API_KEY!, amountUsd: charge,
          payCurrency: method === "card" ? "usdc" : "btc", topupId, origin }),
        nowPaymentsCreateInvoice({ apiKey: process.env.NOWPAYMENTS_API_KEY!, amountUsd: charge, topupId, origin })
          .catch(() => null),
      ]);
      await db.from("topups").update({
        provider_ref: String(payment.payment_id),
        crypto_currency: payment.pay_currency, crypto_amount: payment.pay_amount,
        checkout_url: invoice?.invoiceUrl ?? null,
        metadata: { method, charge, pay_address: payment.pay_address, pay_amount: payment.pay_amount,
          pay_currency: payment.pay_currency, payment_status: payment.payment_status,
          hosted_url: invoice?.invoiceUrl ?? null },
      }).eq("id", topupId);
      topup = { id: topupId, amount, charge, method, status: "pending",
        paymentStatus: payment.payment_status || "waiting", payAddress: payment.pay_address,
        payAmount: payment.pay_amount, payCurrency: payment.pay_currency,
        hostedUrl: invoice?.invoiceUrl ?? null, createdAt: new Date().toISOString() };
    }
    return NextResponse.json({ url: `/checkout/${topupId}`, topupId, amount, charge, topup });
  } catch (e) {
    return handleError(e);
  }
}
