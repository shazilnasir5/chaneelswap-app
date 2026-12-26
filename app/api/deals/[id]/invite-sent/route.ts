// POST /api/deals/:id/invite-sent — seller invited the agent
// as Brand Account Owner; the 7-day inspection starts.
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { inviteSent, publicDeal } from "@/lib/server/escrow";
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
    return NextResponse.json({ deal: publicDeal(await inviteSent(db, params.id, user.id)) });
  } catch (e) {
    return handleError(e);
  }
}
