// Profiles repository. Own profile via `profiles` (RLS: own or
// admin); other sellers via the safe `public_profiles` view.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { User } from "../types";
import { resolveClient } from "./client";
import { userFromProfile, userFromPublicProfile } from "./mappers";
import type { ProfileRow, PublicProfileRow, WalletRow } from "./rows";

export async function getProfile(userId: string, client?: SupabaseClient | null): Promise<User | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const [{ data, error }, wallet] = await Promise.all([
    db.from("profiles").select("*").eq("id", userId).maybeSingle(),
    db.from("wallets").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  if (error) throw error;
  return data ? userFromProfile(data as ProfileRow, wallet.data as WalletRow | null) : null;
}

export async function getPublicProfile(userId: string, client?: SupabaseClient | null): Promise<User | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("public_profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data ? userFromPublicProfile(data as PublicProfileRow) : null;
}

export async function getPublicProfileByUsername(
  username: string,
  client?: SupabaseClient | null
): Promise<User | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db
    .from("public_profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data ? userFromPublicProfile(data as PublicProfileRow) : null;
}

/** Top sellers for ranking widgets (public view, by trust score). */
export async function listTopSellers(limit = 10, client?: SupabaseClient | null): Promise<User[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data, error } = await db
    .from("public_profiles")
    .select("*")
    .order("rating_score", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as PublicProfileRow[]).map(userFromPublicProfile);
}

export async function updateProfile(
  userId: string,
  patch: { name?: string; description?: string; country?: string; avatarUrl?: string },
  client?: SupabaseClient | null
): Promise<User> {
  const db = resolveClient(client)!;
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.country !== undefined) row.country = patch.country;
  if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
  const { data, error } = await db.from("profiles").update(row).eq("id", userId).select("*").single();
  if (error) throw error;
  return userFromProfile(data as ProfileRow);
}
