// POST /api/admin/withdrawals/:id — approve / reject (refunds
// balance) / paid (mark sent). Body: { action, providerRef?, note? }
import { NextResponse } from "next/server";
import { requireAdmin, readJson } from "@/lib/server/auth";
import { reviewWithdrawal } from "@/lib/server/escrow";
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
    const action = body?.action;
    if (action !== "approve" && action !== "reject" && action !== "paid") {
      return NextResponse.json({ error: "invalid_action", message: "action must be approve | reject | paid." }, { status: 400 });
    }
    const withdrawal = await reviewWithdrawal(db, params.id, user.id, action, {
      providerRef: typeof body?.providerRef === "string" ? body.providerRef : undefined,
      note: typeof body?.note === "string" ? body.note : undefined,
    });
    await db.from("admin_audit_log").insert({
      actor_id: user.id, action: `withdrawal.${action}`, target_type: "withdrawal",
      target_id: params.id, detail: { status: withdrawal.status },
    });
    return NextResponse.json({ withdrawal });
  } catch (e) {
    return handleError(e);
  }
}
