// POST /api/deals/:id/accept — seller accepts a funded deal.
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { acceptDeal, publicDeal } from "@/lib/server/escrow";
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
    return NextResponse.json({ deal: publicDeal(await acceptDeal(db, params.id, user.id)) });
  } catch (e) {
    return handleError(e);
  }
}
