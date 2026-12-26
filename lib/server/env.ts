// Server env gates (Phase 2 Stage B). Every API route checks
// these first and returns 503 {error:"not_configured"} when
// its integration is not set up, so the no-env demo preview
// behaves exactly as before. SERVER ONLY — never import from
// client components (service-role / provider secrets).
import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function supabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || undefined;
}
export function supabaseAnonKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined;
}

/** Escrow/deals/withdrawals need Supabase + the service-role key. */
export function isEscrowConfigured(): boolean {
  return Boolean(supabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
export function isStripeConfigured(): boolean {
  return isEscrowConfigured() && Boolean(process.env.STRIPE_SECRET_KEY);
}
export function isStripeWebhookConfigured(): boolean {
  return isStripeConfigured() && Boolean(process.env.STRIPE_WEBHOOK_SECRET);
}
export function isNowPaymentsConfigured(): boolean {
  return isEscrowConfigured() && Boolean(process.env.NOWPAYMENTS_API_KEY);
}
export function isNowPaymentsWebhookConfigured(): boolean {
  return isEscrowConfigured() && Boolean(process.env.NOWPAYMENTS_IPN_SECRET);
}

export function notConfigured(): NextResponse {
  return NextResponse.json({ error: "not_configured" }, { status: 503 });
}
export function jsonError(error: string, status: number, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Service-role client (bypasses RLS). Call only after the gate. */
export function serviceClient(): SupabaseClient {
  return createClient(supabaseUrl()!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Public origin for provider return/callback URLs. */
export function siteOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return configured || new URL(req.url).origin;
}
