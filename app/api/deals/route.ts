// POST /api/deals — Buy: hold price + buyer-pays fee from the
// buyer's balance and start the 24h seller-invite window.
// Body: { listingId } or { serviceId, dealType? }
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { createDealWithHold, publicDeal } from "@/lib/server/escrow";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const body = await readJson(req);
    if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    const deal = await createDealWithHold(db, {
      buyerId: user.id,
      listingId: typeof body.listingId === "string" ? body.listingId : undefined,
      serviceId: typeof body.serviceId === "string" ? body.serviceId : undefined,
      dealType: body.dealType === "instant" || body.dealType === "fee_only" ? body.dealType : "standard",
    });
    return NextResponse.json({ deal: publicDeal(deal) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
