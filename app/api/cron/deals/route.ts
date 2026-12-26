// GET|POST /api/cron/deals — deal timers: 24h invite expiry
// (cancel + refund), 7-day inspection auto-complete, service
// 3-day auto-complete, 7-day payout release. Disputed deals
// are skipped. Auth: Authorization: Bearer $CRON_SECRET
// (Vercel Cron sends this automatically when CRON_SECRET is
// set). Schedule e.g. hourly in vercel.json once live.
import { NextResponse } from "next/server";
import { processDealTimers } from "@/lib/server/escrow";
import { isEscrowConfigured, jsonError, notConfigured, serviceClient } from "@/lib/server/env";
import { handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function run(req: Request) {
  if (!isEscrowConfigured() || !process.env.CRON_SECRET) return notConfigured();
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return jsonError("unauthorized", 401);
  }
  try {
    return NextResponse.json({ ok: true, ...(await processDealTimers(serviceClient())) });
  } catch (e) {
    return handleError(e);
  }
}

export const GET = run;
export const POST = run;
