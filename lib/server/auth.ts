// API-route authentication (Phase 2 Stage B). Clients send the
// Supabase session access token as `Authorization: Bearer …`
// (the browser session lives in localStorage, so there is no
// cookie for route handlers to read). The token is verified
// against Supabase Auth; role/KYC come from the profiles row.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { jsonError, supabaseAnonKey, supabaseUrl } from "./env";
import type { NextResponse } from "next/server";

export interface ApiUser {
  id: string;
  email: string;
  role: "buyer" | "seller" | "admin";
  kycStatus: "not_submitted" | "pending" | "approved" | "rejected";
}

type AuthOutcome = { user: ApiUser; error: null } | { user: null; error: NextResponse };

export async function requireUser(req: Request, db: SupabaseClient): Promise<AuthOutcome> {
  const header = req.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return { user: null, error: jsonError("unauthorized", 401) };

  // Verify the JWT with Supabase Auth (anon client, no session).
  const anon = createClient(supabaseUrl()!, supabaseAnonKey() || process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) return { user: null, error: jsonError("unauthorized", 401) };

  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("id, email, role, kyc_status")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError) return { user: null, error: jsonError("profile_lookup_failed", 500) };
  if (!profile) return { user: null, error: jsonError("profile_not_found", 403) };

  return {
    user: {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      kycStatus: profile.kyc_status,
    },
    error: null,
  };
}

export async function requireAdmin(req: Request, db: SupabaseClient): Promise<AuthOutcome> {
  const outcome = await requireUser(req, db);
  if (outcome.error) return outcome;
  if (outcome.user.role !== "admin") return { user: null, error: jsonError("forbidden", 403) };
  return outcome;
}

/** Parse a JSON body; returns null on malformed/empty input. */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}
