// POST /api/account/welcome — send the welcome email once per
// account (Phase 2 Stage C). Called fire-and-forget by
// lib/auth.ts ensureProfile() after sign-in/sign-up; deduped
// on the notifications event_key so repeat calls never
// re-send. 503 in demo mode (no Supabase/service key).
// Note: Supabase Auth still sends its own confirmation /
// password-reset emails; this is the branded welcome only.
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/server/auth";
import { sendTemplateEmail } from "@/lib/server/email";
import { serviceClient } from "@/lib/server/env";
import { escrowGate, handleError } from "@/lib/server/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const gate = escrowGate();
  if (gate) return gate;
  try {
    const db = serviceClient();
    const { user, error } = await requireUser(req, db);
    if (error) return error;

    const eventKey = `welcome:${user.id}`;
    const { data: existing } = await db
      .from("notifications")
      .select("id")
      .eq("user_id", user.id)
      .eq("metadata->>event_key", eventKey)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, sent: false, duplicate: true });

    const { data: profile } = await db
      .from("profiles").select("name, email").eq("id", user.id).maybeSingle();
    await db.from("notifications").insert({
      user_id: user.id,
      title: "Welcome to ChaneelSwap",
      body: "Your account is ready. Complete KYC before your first listing or withdrawal.",
      link: "/profile",
      type: "system",
      metadata: { event_key: eventKey },
    });
    const result = await sendTemplateEmail(profile?.email || user.email, "welcome", {
      name: profile?.name,
    });
    return NextResponse.json({ ok: true, sent: result.sent, mode: result.mode });
  } catch (e) {
    return handleError(e);
  }
}
