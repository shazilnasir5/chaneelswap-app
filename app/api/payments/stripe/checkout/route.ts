// POST /api/payments/stripe/checkout — card top-up via Stripe
// Checkout. Body: { amount } (USD). Returns { url, topupId }.
// Buyer KYC is required once lifetime card top-ups reach $500.
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { CARD_KYC_TOPUP_THRESHOLD, EscrowError } from "@/lib/server/escrow";
import { isStripeConfigured, notConfigured, serviceClient, siteOrigin } from "@/lib/server/env";
import { createTopup, stripeCreateCheckoutSession, validTopupAmount } from "@/lib/server/payments";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isStripeConfigured()) return notConfigured();
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const body = await readJson(req);
    const amount = validTopupAmount(body?.amount);

    if (user.kycStatus !== "approved") {
      const { data: wallet } = await db.from("wallets")
        .select("lifetime_topups").eq("user_id", user.id).maybeSingle();
      const lifetime = Number(wallet?.lifetime_topups || 0);
      if (lifetime + amount >= CARD_KYC_TOPUP_THRESHOLD) {
        throw new EscrowError("kyc_required", 403,
          `Card top-ups of $${CARD_KYC_TOPUP_THRESHOLD} or more in total require approved KYC.`);
      }
    }

    const topupId = await createTopup(db, user.id, "stripe", amount);
    const session = await stripeCreateCheckoutSession({
      secretKey: process.env.STRIPE_SECRET_KEY!,
      amountUsd: amount,
      topupId,
      userId: user.id,
      email: user.email,
      origin: siteOrigin(req),
    });
    await db.from("topups").update({ provider_ref: session.id, checkout_url: session.url }).eq("id", topupId);
    return NextResponse.json({ url: session.url, topupId });
  } catch (e) {
    return handleError(e);
  }
}
