// POST /api/admin/deals/:id — admin override / dispute release.
// Body: { action: resume|refund_buyer|force_cancel|
//         force_complete|partial_release|mark_delivered,
//         sellerAmount? }  (partial_release only)
import { NextResponse } from "next/server";
import { requireAdmin, readJson } from "@/lib/server/auth";
import { adminDealAction, publicDeal } from "@/lib/server/escrow";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireAdmin(req, db);
    if (error) return error;
    const body = await readJson(req);
    const action = typeof body?.action === "string" ? body.action : "";
    const sellerAmount = typeof body?.sellerAmount === "number" ? body.sellerAmount : undefined;
    const deal = await adminDealAction(db, params.id, user.id, action, sellerAmount);
    await db.from("admin_audit_log").insert({
      actor_id: user.id, action: `deal.${action}`, target_type: "deal",
      target_id: params.id, detail: { sellerAmount: sellerAmount ?? null, status: deal.status },
    });
    return NextResponse.json({ deal: publicDeal(deal) });
  } catch (e) {
    return handleError(e);
  }
}
