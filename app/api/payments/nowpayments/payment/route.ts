// POST /api/payments/nowpayments/payment — direct payment for our
// checkout page. Body: { topupId, payCurrency }.
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { isNowPaymentsConfigured, jsonError, notConfigured, serviceClient, siteOrigin } from "@/lib/server/env";
import { EscrowError } from "@/lib/server/escrow";
import { nowPaymentsCreatePayment } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set(["btc","eth","usdttrc20","usdterc20","usdtbsc","usdc","usdcbsc","usdcsol","ltc","sol","trx","bnbbsc","xrp","xmr","usdtmatic","usdtsol","usdtavaxc"]);

export async function POST(req: Request) {
  if (!isNowPaymentsConfigured()) return notConfigured();
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const body = await readJson(req);
    const topupId = typeof body?.topupId === "string" ? body.topupId : "";
    const payCurrency = typeof body?.payCurrency === "string" ? body.payCurrency.toLowerCase() : "";
    if (!ALLOWED.has(payCurrency)) return jsonError("invalid_currency", 400);
    const { data: topup } = await db.from("topups").select("*").eq("id", topupId).maybeSingle();
    if (!topup || topup.user_id !== user.id) return jsonError("topup_not_found", 404);
    if (topup.status === "completed") return jsonError("already_completed", 409);
    const charge = Number(topup.metadata?.charge) || Number(topup.amount);
    const payment = await nowPaymentsCreatePayment({
      apiKey: process.env.NOWPAYMENTS_API_KEY!,
      amountUsd: charge,
      payCurrency,
      topupId,
      origin: siteOrigin(req),
    });
    const { error: updateError } = await db.from("topups").update({
      provider_ref: String(payment.payment_id),
      crypto_currency: payment.pay_currency,
      crypto_amount: payment.pay_amount,
      metadata: { ...(topup.metadata ?? {}), pay_address: payment.pay_address, pay_amount: payment.pay_amount,
        pay_currency: payment.pay_currency, payment_status: payment.payment_status },
    }).eq("id", topupId);
    if (updateError) throw new EscrowError("topup_update_failed", 500, updateError.message);
    return NextResponse.json({ payment, topup: {
      id: topupId,
      amount: Number(topup.amount),
      charge: Number(topup.metadata?.charge) || Number(topup.amount),
      method: topup.metadata?.method || "crypto",
      status: "pending",
      paymentStatus: payment.payment_status,
      payAddress: payment.pay_address,
      payAmount: payment.pay_amount,
      payCurrency: payment.pay_currency,
      hostedUrl: topup.checkout_url || null,
      createdAt: topup.created_at,
    } });
  } catch (e) {
    return handleError(e);
  }
}
