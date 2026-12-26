// POST /api/deals/:id/cancel — either party cancels before
// completion; price + fee refund to the buyer balance.
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { cancelDeal, getDealRow, publicDeal, EscrowError } from "@/lib/server/escrow";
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
    if (deal.buyer_id !== user.id && deal.seller_id !== user.id && user.role !== "admin") {
      throw new EscrowError("forbidden", 403, "You are not a party to this deal.");
    }
    return NextResponse.json({ deal: publicDeal(await cancelDeal(db, params.id, user.id)) });
  } catch (e) {
    return handleError(e);
  }
}
