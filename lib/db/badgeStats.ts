import { getBrowserClient } from "./client";
import type { SellerSalesStats } from "../config";

/**
 * Public completed-sales counts per seller, for profile badges.
 * Returns an empty map in demo mode or if the RPC is unavailable;
 * badges then fall back to the public profile aggregates.
 */
export async function fetchSellerBadgeStats(): Promise<Map<string, SellerSalesStats>> {
  const out = new Map<string, SellerSalesStats>();
  try {
    const db = getBrowserClient();
    if (!db) return out;
    const { data, error } = await db.rpc("seller_badge_stats");
    if (error || !Array.isArray(data)) return out;
    for (const row of data as {
      seller_id: string;
      completed_deals: number | string;
      completed_this_month: number | string;
    }[]) {
      out.set(row.seller_id, {
        completedDeals: Number(row.completed_deals) || 0,
        completedThisMonth: Number(row.completed_this_month) || 0,
      });
    }
  } catch {
    return out;
  }
  return out;
}
