// GET /api/admin/withdrawals?status=requested — admin payout
// queue (oldest first, ~48h SLA). Statuses: requested
// (pending) | approved | processing | completed (paid) |
// rejected | cancelled. Omit status for all recent.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { publicWithdrawal } from "@/lib/server/escrow";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { error } = await requireAdmin(req, db);
    if (error) return error;
    const status = new URL(req.url).searchParams.get("status");
    let q = db.from("withdrawals").select("*").order("created_at", { ascending: true }).limit(200);
    if (status) q = q.eq("status", status === "pending" ? "requested" : status === "paid" ? "completed" : status);
    const { data, error: qError } = await q;
    if (qError) throw qError;
    return NextResponse.json({ withdrawals: (data || []).map(publicWithdrawal) });
  } catch (e) {
    return handleError(e);
  }
}
