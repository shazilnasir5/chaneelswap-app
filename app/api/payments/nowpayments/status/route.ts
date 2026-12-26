// GET /api/payments/nowpayments/status?topupId= — checkout polling.
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { creditTopup } from "@/lib/server/escrow";
import { isNowPaymentsConfigured, jsonError, notConfigured, serviceClient } from "@/lib/server/env";
import { nowPaymentsGetPayment } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isNowPaymentsConfigured()) return notConfigured();
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const topupId = new URL(req.url).searchParams.get("topupId") ?? "";
    const { data: topup } = await db.from("topups").select("*").eq("id", topupId).maybeSingle();
    if (!topup || topup.user_id !== user.id) return jsonError("topup_not_found", 404);

    let paymentStatus = (topup.metadata?.payment_status as string) || null;
    if (topup.provider_ref && topup.status !== "completed") {
      const payment = await nowPaymentsGetPayment(process.env.NOWPAYMENTS_API_KEY!, topup.provider_ref);
      if (payment) {
        paymentStatus = payment.payment_status;
        if (paymentStatus === "finished" || paymentStatus === "confirmed") {
          await creditTopup(db, topupId, Number(topup.amount), {
            cryptoAmount: Number((payment as any).actually_paid) || undefined,
            cryptoCurrency: payment.pay_currency,
          });
          topup.status = "completed";
        } else if (["failed", "expired", "refunded"].includes(paymentStatus)) {
          await db.from("topups").update({ status: paymentStatus === "refunded" ? "refunded" : paymentStatus })
            .eq("id", topupId).in("status", ["pending", "processing"]);
          topup.status = paymentStatus;
        }
        await db.from("topups").update({
          metadata: { ...(topup.metadata ?? {}), payment_status: paymentStatus },
        }).eq("id", topupId);
      }
    }
    return NextResponse.json({
      topup: {
        id: topup.id, amount: Number(topup.amount),
        charge: Number(topup.metadata?.charge) || Number(topup.amount),
        method: topup.metadata?.method || "crypto",
        status: topup.status, paymentStatus,
        payAddress: topup.metadata?.pay_address || null,
        payAmount: topup.metadata?.pay_amount || null,
        payCurrency: topup.metadata?.pay_currency || null,
        hostedUrl: topup.checkout_url || topup.metadata?.hosted_url || null,
        createdAt: topup.created_at,
      },
    });
  } catch (e) {
    return handleError(e);
  }
}
