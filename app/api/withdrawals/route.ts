// POST /api/withdrawals — request a payout (KYC-approved only;
// funds debit immediately, crypto fee flat $1, card = refund
// to the original top-up card). GET — my withdrawal history.
// Body: { method, amount, destination?, cryptoCurrency? }
import { NextResponse } from "next/server";
import { requireUser, readJson } from "@/lib/server/auth";
import { publicWithdrawal, requestWithdrawal } from "@/lib/server/escrow";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const METHODS = ["card", "crypto", "bank", "payoneer", "manual"] as const;

export async function POST(req: Request) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const body = await readJson(req);
    const method = METHODS.find((m) => m === body?.method);
    const amount = typeof body?.amount === "number" ? body.amount : NaN;
    if (!method || !Number.isFinite(amount)) {
      return NextResponse.json({ error: "invalid_request", message: "method and numeric amount are required." }, { status: 400 });
    }
    const withdrawal = await requestWithdrawal(db, {
      userId: user.id,
      kycStatus: user.kycStatus,
      method,
      amount,
      destination: typeof body?.destination === "string" ? body.destination : undefined,
      cryptoCurrency: typeof body?.cryptoCurrency === "string" ? body.cryptoCurrency : undefined,
    });
    return NextResponse.json({ withdrawal }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

export async function GET(req: Request) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;
    const { data, error: qError } = await db.from("withdrawals").select("*")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    if (qError) throw qError;
    return NextResponse.json({ withdrawals: (data || []).map(publicWithdrawal) });
  } catch (e) {
    return handleError(e);
  }
}
