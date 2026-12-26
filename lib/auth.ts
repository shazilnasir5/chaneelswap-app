// Real authentication (Phase 2 Stage A) — Supabase Auth.
//
// Only used when isSupabaseConfigured() is true. In demo mode
// every function here is inert (returns an error string /
// null) and components/AuthProvider.tsx keeps using the demo
// logins in lib/store.tsx, so the UI is unchanged.
//
// Flow: email/password or Google OAuth -> Supabase session ->
// profile row (created by the handle_new_user DB trigger;
// ensureProfile() is the client-side safety net) -> mapped to
// the app User shape and synced into the store by
// AuthProvider, so existing pages keep reading useStore().user.

"use client";

import { useEffect, useState } from "react";
import type { Session, User as AuthUser } from "@supabase/supabase-js";
import { getBrowserClient, isSupabaseConfigured } from "./db/client";
import { getProfile } from "./db/profiles";
import type { Role, User } from "./types";

export { isSupabaseConfigured };

export interface AuthResult {
  /** Human-readable error, or null on success (mirrors store login/signup). */
  error: string | null;
  session: Session | null;
  /** True when signup succeeded but email confirmation is pending (no session yet). */
  needsEmailConfirmation?: boolean;
}

const NOT_CONFIGURED = "Authentication is not configured (demo mode).";

function friendlyError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Invalid email or password.";
  if (/already registered|already exists/i.test(message))
    return "An account with this email already exists. Please sign in.";
  if (/email not confirmed/i.test(message))
    return "Please confirm your email first — check your inbox for the confirmation link.";
  if (/password should be at least/i.test(message)) return "Password must be at least 6 characters.";
  return message;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const db = getBrowserClient();
  if (!db) return { error: NOT_CONFIGURED, session: null };
  const { data, error } = await db.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) return { error: friendlyError(error.message), session: null };
  return { error: null, session: data.session };
}

export async function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
  role: Exclude<Role, "admin">;
  country?: string;
}): Promise<AuthResult> {
  const db = getBrowserClient();
  if (!db) return { error: NOT_CONFIGURED, session: null };
  const { data, error } = await db.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      // Read by handle_new_user() to bootstrap the profile row.
      // Role is clamped server-side; 'admin' can never self-grant.
      data: { name: input.name, role: input.role, country: input.country ?? "" },
      emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    },
  });
  if (error) return { error: friendlyError(error.message), session: null };
  // With email confirmation on, signUp returns a user but no session.
  return {
    error: null,
    session: data.session,
    needsEmailConfirmation: !data.session,
  };
}

/** Redirects to Google; session is picked up on return via onAuthStateChange. */
export async function signInWithGoogle(redirectTo?: string): Promise<{ error: string | null }> {
  const db = getBrowserClient();
  if (!db) return { error: NOT_CONFIGURED };
  if (typeof window !== "undefined") {
    // OAuth returns to the site origin; keep the checkout or page
    // the user started on and restore it after the session is established.
    const intended = window.location.pathname + window.location.search + window.location.hash;
    sessionStorage.setItem("chaneelswap:oauth_return", intended);
  }
  const { error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectTo ?? (typeof window !== "undefined" ? window.location.origin : undefined),
    },
  });
  return { error: error ? friendlyError(error.message) : null };
}

export async function sendPasswordReset(email: string): Promise<{ error: string | null }> {
  const db = getBrowserClient();
  if (!db) return { error: NOT_CONFIGURED };
  const { error } = await db.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: typeof window !== "undefined" ? `${window.location.origin}/login` : undefined,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export async function signOut(): Promise<void> {
  const db = getBrowserClient();
  if (!db) return;
  await db.auth.signOut();
}

export async function getSession(): Promise<Session | null> {
  const db = getBrowserClient();
  if (!db) return null;
  const { data } = await db.auth.getSession();
  return data.session;
}

/**
 * Subscribe to session changes (sign in/out, OAuth return,
 * token refresh). Returns an unsubscribe function; no-op in
 * demo mode.
 */
export function onAuthStateChange(
  callback: (session: Session | null) => void
): () => void {
  const db = getBrowserClient();
  if (!db) return () => {};
  const { data } = db.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}

/**
 * Profile bootstrap safety net: the DB trigger normally
 * creates the profile + wallet on signup; if the row is
 * missing (e.g. trigger added after the user), create it.
 * Returns the app-shape User, or null in demo mode.
 */
export async function ensureProfile(authUser: AuthUser): Promise<User | null> {
  const db = getBrowserClient();
  if (!db) return null;
  const existing = await getProfile(authUser.id, db);
  if (existing) {
    requestWelcomeEmail(db, authUser.id);
    return existing;
  }

  const meta = authUser.user_metadata ?? {};
  const email = authUser.email ?? "";
  const name =
    (typeof meta.name === "string" && meta.name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    email.split("@")[0] ||
    "ChaneelSwap Member";
  const base =
    email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "") || "user";
  const role: Role = meta.role === "seller" ? "seller" : "buyer";

  for (let attempt = 0; attempt < 20; attempt++) {
    const username = attempt === 0 ? base : `${base}${attempt + 1}`;
    const { error } = await db.from("profiles").insert({
      id: authUser.id,
      name,
      username,
      email,
      role,
      country: typeof meta.country === "string" ? meta.country : "",
      avatar_seed: authUser.id,
      avatar_url: typeof meta.avatar_url === "string" ? meta.avatar_url : null,
    });
    if (!error) break;
    if (error.code === "23505" && /username/.test(error.message)) continue;
    // Row may have appeared via trigger between check and insert.
    if (error.code === "23505") break;
    throw error;
  }
  // Wallet is created by trigger on profile insert; ignore if present.
  await db.from("wallets").insert({ user_id: authUser.id }).then(
    () => undefined,
    () => undefined
  );
  requestWelcomeEmail(db, authUser.id);
  return getProfile(authUser.id, db);
}

/**
 * Fire-and-forget welcome-email ping (Stage C). The server
 * route dedupes per account; the localStorage flag just avoids
 * calling it on every sign-in from this browser. Inert in demo
 * mode (ensureProfile returns before this) and on any failure.
 */
function requestWelcomeEmail(db: NonNullable<ReturnType<typeof getBrowserClient>>, userId: string): void {
  if (typeof window === "undefined") return;
  const flag = `chaneelswap:welcome-pinged:${userId}`;
  try {
    if (window.localStorage.getItem(flag)) return;
    window.localStorage.setItem(flag, "1");
  } catch {
    /* private mode etc. — server dedupe still protects */
  }
  void (async () => {
    try {
      const { data } = await db.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      await fetch("/api/account/welcome", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      /* welcome email is best-effort */
    }
  })();
}

/** Minimal app User from the auth session alone. Used when the
 * profile query fails so a valid login still shows in the UI
 * instead of silently appearing signed out. */
export function userFromSession(authUser: AuthUser): User {
  const meta = authUser.user_metadata ?? {};
  const email = authUser.email ?? "";
  const nowIso = new Date().toISOString();
  return {
    id: authUser.id,
    name: (typeof meta.name === "string" && meta.name) || (typeof meta.full_name === "string" && meta.full_name) || email.split("@")[0] || "ChaneelSwap Member",
    username: email.split("@")[0].toLowerCase().replace(/[^a-z0-9]+/g, "") || "user",
    email, password: "", role: meta.role === "seller" ? "seller" : "buyer",
    country: typeof meta.country === "string" ? meta.country : "",
    kycStatus: "not_submitted", createdAt: authUser.created_at ?? nowIso,
    avatarSeed: authUser.id, rating: 0, ratingScore: 0, reviewCount: 0,
    badges: [], dealsClosed: 0, channelsSold: 0, servicesSold: 0,
    memberSince: authUser.created_at ?? nowIso, avgResponseHours: 24,
    onTimeDelivery: 100, lastActive: nowIso, online: true, description: "", balance: 0,
  };
}

/** Current signed-in user as the app User shape (null = signed out or demo mode). */
export async function getCurrentUser(): Promise<User | null> {
  const session = await getSession();
  if (!session) return null;
  return ensureProfile(session.user);
}

export function isAdmin(user: User | null | undefined): boolean {
  return user?.role === "admin";
}

export interface AuthSessionState {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
}

/**
 * Hook form of the session listener. In demo mode returns
 * configured=false, loading=false, user=null immediately —
 * callers fall back to useStore().user.
 */
export function useAuthSession(): AuthSessionState {
  const configured = isSupabaseConfigured();
  const [state, setState] = useState<AuthSessionState>({
    configured,
    loading: configured,
    session: null,
    user: null,
    isAdmin: false,
  });

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    const apply = async (session: Session | null) => {
      const user = session ? await ensureProfile(session.user).catch(() => null) : null;
      if (!cancelled) {
        setState({ configured, loading: false, session, user, isAdmin: isAdmin(user) });
      }
    };
    getSession().then(apply);
    const unsubscribe = onAuthStateChange(apply);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [configured]);

  return state;
}
