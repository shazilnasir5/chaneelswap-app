// POST /api/deals/:id/dispute — either party freezes the deal
// for admin review. Body: { reason }
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { openDispute, publicDeal } from "@/lib/server/escrow";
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
    const body = await readJson(req);
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    if (!reason) return NextResponse.json({ error: "reason_required" }, { status: 400 });
    return NextResponse.json({ deal: publicDeal(await openDispute(db, params.id, user.id, reason)) });
  } catch (e) {
    return handleError(e);
  }
}
