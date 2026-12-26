// Supabase client creation + configuration gate (Phase 2 Stage A).
//
// Graceful fallback: with no NEXT_PUBLIC_SUPABASE_URL /
// NEXT_PUBLIC_SUPABASE_ANON_KEY set, isSupabaseConfigured() is
// false, getBrowserClient() returns null, and the app runs
// exactly as before on the localStorage demo store
// (lib/store.tsx). Nothing in lib/db or lib/auth is called in
// that mode except the gate check itself.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True only when both public Supabase env vars are present. */
export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey);
}

let browserClient: SupabaseClient | null = null;

/**
 * Shared browser client (anon key, RLS applies). Returns null
 * in demo mode. Safe to call during SSR — returns null there
 * too unless configured, and never touches window/localStorage
 * at creation time beyond supabase-js defaults.
 */
export function getBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!browserClient) {
    browserClient = createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return browserClient;
}

/**
 * Server-only client (service-role key, bypasses RLS).
 * For API routes / cron in later stages: money moves, webhook
 * processing, admin actions. Throws if called in the browser
 * or when SUPABASE_SERVICE_ROLE_KEY is not set — never expose
 * that key to the client (no NEXT_PUBLIC_ prefix).
 */
export function getServiceClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("getServiceClient() must never run in the browser.");
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase service client not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Thrown by repository writes when Supabase is not configured. */
export class DbNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured (demo mode). Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
    this.name = "DbNotConfiguredError";
  }
}

/**
 * Resolve the client for a repository call: explicit client
 * wins (server code passes getServiceClient()), otherwise the
 * browser client. Reads pass `required: false` and get null in
 * demo mode; writes require a client and throw in demo mode.
 */
export function resolveClient(
  client?: SupabaseClient | null,
  required = true
): SupabaseClient | null {
  const resolved = client ?? getBrowserClient();
  if (!resolved && required) throw new DbNotConfiguredError();
  return resolved;
}
