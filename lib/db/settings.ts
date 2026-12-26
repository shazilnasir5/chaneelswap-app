// Site settings repository (single row, id = 1). Public read.
import type { SupabaseClient } from "@supabase/supabase-js";
import { defaultFeeTiers, defaultMinFee, siteConfig } from "../config";
import type { SiteSettings } from "../types";
import { resolveClient } from "./client";
import { settingsFromRow } from "./mappers";
import type { SiteSettingsRow } from "./rows";

/** Falls back to lib/config defaults in demo mode or if the row is missing. */
export async function getSiteSettings(client?: SupabaseClient | null): Promise<SiteSettings> {
  const fallback: SiteSettings = {
    feeTiers: defaultFeeTiers,
    minFee: defaultMinFee,
    announcement: "",
    supportEmail: siteConfig.supportEmail,
  };
  const db = resolveClient(client, false);
  if (!db) return fallback;
  const { data, error } = await db.from("site_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data ? settingsFromRow(data as SiteSettingsRow) : fallback;
}

/** Admin only (RLS). */
export async function updateSiteSettings(
  settings: SiteSettings,
  client?: SupabaseClient | null
): Promise<SiteSettings> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("site_settings")
    .update({
      fee_tiers: settings.feeTiers,
      min_fee: settings.minFee,
      announcement: settings.announcement,
      support_email: settings.supportEmail,
    })
    .eq("id", 1)
    .select("*")
    .single();
  if (error) throw error;
  return settingsFromRow(data as SiteSettingsRow);
}
