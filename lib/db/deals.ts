// Deals repository. Stage A is data access only: the escrow
// state machine + ledger moves land in Stage B and will run
// server-side (service role) — client writes here are limited
// by RLS to the deal parties.
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateFee } from "../config";
import type { Deal, DealStatus, DealType, SiteSettings } from "../types";
import { resolveClient } from "./client";
import { dealFromRow } from "./mappers";
import type { DealRow } from "./rows";

export async function listDealsForUser(
  userId: string,
  client?: SupabaseClient | null
): Promise<Deal[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data, error } = await db
    .from("deals")
    .select("*")
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as DealRow[]).map(dealFromRow);
}

export async function getDeal(id: string, client?: SupabaseClient | null): Promise<Deal | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("deals").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? dealFromRow(data as DealRow) : null;
}

export interface CreateDealInput {
  buyerId: string;
  sellerId: string;
  price: number;
  type: DealType;
  listingId?: string;
  serviceId?: string;
  /** Fee tiers/min from site_settings; defaults to lib/config. */
  settings?: Pick<SiteSettings, "feeTiers" | "minFee">;
}

/**
 * Create a deal row with the buyer-pays amount-tier fee
 * snapshotted (fee, fee_rate, buyer_fee; seller_fee = 0).
 * No money moves here — Stage B debits price+fee into escrow.
 */
export async function createDeal(input: CreateDealInput, client?: SupabaseClient | null): Promise<Deal> {
  const db = resolveClient(client)!;
  const fee = calculateFee(input.price, {
    tiers: input.settings?.feeTiers,
    minFee: input.settings?.minFee,
  });
  const { data, error } = await db
    .from("deals")
    .insert({
      buyer_id: input.buyerId,
      seller_id: input.sellerId,
      listing_id: input.listingId ?? null,
      service_id: input.serviceId ?? null,
      price: input.price,
      fee: fee.fee,
      fee_rate: fee.rate,
      fee_payer: "buyer",
      buyer_fee: fee.buyerFee,
      seller_fee: 0,
      deal_type: input.type,
      status: "pending_seller",
      history: [{ status: "pending_seller", at: new Date().toISOString(), by: input.buyerId }],
    })
    .select("*")
    .single();
  if (error) throw error;
  return dealFromRow(data as DealRow);
}

/** Advance status + append history. Stage B replaces this with server-side transitions. */
export async function updateDealStatus(
  id: string,
  status: DealStatus,
  byUserId: string,
  client?: SupabaseClient | null
): Promise<Deal> {
  const db = resolveClient(client)!;
  const current = await getDeal(id, db);
  if (!current) throw new Error(`Deal ${id} not found.`);
  const patch: Record<string, unknown> = {
    status,
    history: [...current.history, { status, at: new Date().toISOString(), by: byUserId }],
  };
  if (status === "completed") patch.completed_at = new Date().toISOString();
  if (status === "service_delivered") {
    const now = new Date();
    patch.delivered_at = now.toISOString();
    patch.auto_complete_at = new Date(now.getTime() + 3 * 24 * 3600 * 1000).toISOString();
  }
  const { data, error } = await db.from("deals").update(patch).eq("id", id).select("*").single();
  if (error) throw error;
  return dealFromRow(data as DealRow);
}
