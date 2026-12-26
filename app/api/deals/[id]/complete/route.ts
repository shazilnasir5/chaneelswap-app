// POST /api/deals/:id/complete — buyer confirms completion
// (fee → platform, price → seller pending-payout, +7d credit).
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { completeDeal, getDealRow, publicDeal, EscrowError } from "@/lib/server/escrow";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const deal = await getDealRow(db, params.id);
    if (deal.buyer_id !== user.id && user.role !== "admin") {
      throw new EscrowError("forbidden", 403, "Only the buyer can confirm completion.");
    }
    return NextResponse.json({ deal: publicDeal(await completeDeal(db, params.id, user.id)) });
  } catch (e) {
    return handleError(e);
  }
}
