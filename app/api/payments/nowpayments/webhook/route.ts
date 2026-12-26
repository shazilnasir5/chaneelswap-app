// POST /api/payments/nowpayments/webhook — NOWPayments IPN,
// HMAC-SHA512 signature verified (x-nowpayments-sig). On
// finished/confirmed the USD price amount is credited to the
// wallet. Partial payments are recorded but not auto-credited
// (admin reviews); failed/expired close the topup.
import { NextResponse } from "next/server";
import { creditTopup, round2 } from "@/lib/server/escrow";
import { isNowPaymentsWebhookConfigured, jsonError, notConfigured, serviceClient } from "@/lib/server/env";
import { markPaymentEvent, recordPaymentEvent, verifyNowPaymentsSignature } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isNowPaymentsWebhookConfigured()) return notConfigured();
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return jsonError("invalid_json", 400);
  }
  if (!verifyNowPaymentsSignature(payload, req.headers.get("x-nowpayments-sig"), process.env.NOWPAYMENTS_IPN_SECRET!)) {
    return jsonError("invalid_signature", 400);
  }
  try {
    const db = serviceClient();
    const status = String(payload.payment_status || "");
    // One payment sends several IPNs (waiting → confirming → finished).
    const eventId = `${payload.payment_id || payload.invoice_id || "unknown"}:${status}`;
    const fresh = await recordPaymentEvent(db, "nowpayments", eventId, status, payload);
    if (!fresh) return NextResponse.json({ received: true, duplicate: true });

    const topupId = typeof payload.order_id === "string" ? payload.order_id : null;
    if (!topupId) {
      await markPaymentEvent(db, "nowpayments", eventId, "ignored");
      return NextResponse.json({ received: true, ignored: true });
    }

    if (status === "finished" || status === "confirmed") {
      const amount = round2(Number(payload.price_amount || 0));
      const result = await creditTopup(db, topupId, amount, {
        cryptoAmount: Number(payload.actually_paid) || undefined,
        cryptoCurrency: typeof payload.pay_currency === "string" ? payload.pay_currency : undefined,
      });
      await markPaymentEvent(db, "nowpayments", eventId, "processed");
      return NextResponse.json({ received: true, ...result });
    }

    if (status === "failed" || status === "expired" || status === "refunded") {
      await db.from("topups").update({ status: status === "refunded" ? "refunded" : status === "expired" ? "expired" : "failed" })
        .eq("id", topupId).in("status", ["pending", "processing"]);
    } else if (status === "confirming" || status === "sending" || status === "partially_paid") {
      await db.from("topups").update({ status: "processing" })
        .eq("id", topupId).in("status", ["pending", "processing"]);
    }
    await markPaymentEvent(db, "nowpayments", eventId, "ignored");
    return NextResponse.json({ received: true, ignored: true, paymentStatus: status });
  } catch (e) {
    return handleError(e); // 5xx → NOWPayments retries; processing is idempotent
  }
}
