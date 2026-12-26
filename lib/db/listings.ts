// Listings repository. Public reads see live listings only
// (RLS); sellers/admins also see their own pending/paused rows.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Listing, ListingInput, ListingStatus } from "../types";
import { resolveClient } from "./client";
import { listingFromRow, listingToRow } from "./mappers";
import type { ListingRow } from "./rows";

export interface ListListingsOptions {
  status?: ListingStatus | "all";
  sellerId?: string;
  niche?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function listListings(
  opts: ListListingsOptions = {},
  client?: SupabaseClient | null
): Promise<Listing[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db.from("listings").select("*").order("bumped_at", { ascending: false });
  const status = opts.status ?? "live";
  if (status !== "all") q = q.eq("status", status);
  if (opts.sellerId) q = q.eq("seller_id", opts.sellerId);
  if (opts.niche) q = q.eq("niche", opts.niche);
  if (opts.search) q = q.ilike("channel_name", `%${opts.search}%`);
  const from = opts.offset ?? 0;
  q = q.range(from, from + (opts.limit ?? 100) - 1);
  const { data, error } = await q;
  if (error) throw error;
  return (data as ListingRow[]).map(listingFromRow);
}

export async function getListing(id: string, client?: SupabaseClient | null): Promise<Listing | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("listings").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? listingFromRow(data as ListingRow) : null;
}

/** New listings start pending (RLS enforces it for sellers). */
export async function createListing(
  sellerId: string,
  input: ListingInput,
  client?: SupabaseClient | null
): Promise<Listing> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("listings")
    .insert({ ...listingToRow(sellerId, input), status: "pending" })
    .select("*")
    .single();
  if (error) throw error;
  return listingFromRow(data as ListingRow);
}

export async function updateListing(
  id: string,
  patch: Partial<Listing>,
  client?: SupabaseClient | null
): Promise<Listing> {
  const db = resolveClient(client)!;
  const { sellerId, ...rest } = patch;
  const row = listingToRow(sellerId ?? "", rest as ListingInput);
  delete row.seller_id;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.featured !== undefined) row.featured = patch.featured;
  const { data, error } = await db.from("listings").update(row).eq("id", id).select("*").single();
  if (error) throw error;
  return listingFromRow(data as ListingRow);
}

export async function deleteListing(id: string, client?: SupabaseClient | null): Promise<void> {
  const db = resolveClient(client)!;
  const { error } = await db.from("listings").delete().eq("id", id);
  if (error) throw error;
}
