// Services repository (creator services marketplace).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Service, ServiceInput, ServiceStatus } from "../types";
import { resolveClient } from "./client";
import { serviceFromRow, serviceToRow } from "./mappers";
import type { ServiceRow } from "./rows";

export function slugify(title: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return base || "service";
}

export async function listServices(
  opts: { status?: ServiceStatus | "all"; sellerId?: string; category?: string; limit?: number } = {},
  client?: SupabaseClient | null
): Promise<Service[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db.from("services").select("*").order("created_at", { ascending: false });
  const status = opts.status ?? "live";
  if (status !== "all") q = q.eq("status", status);
  if (opts.sellerId) q = q.eq("seller_id", opts.sellerId);
  if (opts.category) q = q.eq("category", opts.category);
  q = q.limit(opts.limit ?? 100);
  const { data, error } = await q;
  if (error) throw error;
  return (data as ServiceRow[]).map(serviceFromRow);
}

export async function getService(id: string, client?: SupabaseClient | null): Promise<Service | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("services").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? serviceFromRow(data as ServiceRow) : null;
}

export async function getServiceBySlug(slug: string, client?: SupabaseClient | null): Promise<Service | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("services").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? serviceFromRow(data as ServiceRow) : null;
}

/** New services start pending (RLS enforces it for sellers). Slug collisions get a numeric suffix. */
export async function createService(
  sellerId: string,
  input: ServiceInput,
  client?: SupabaseClient | null
): Promise<Service> {
  const db = resolveClient(client)!;
  const base = slugify(input.title);
  for (let attempt = 0; attempt < 20; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await db
      .from("services")
      .insert({ ...serviceToRow(sellerId, slug, input), status: "pending" })
      .select("*")
      .single();
    if (!error) return serviceFromRow(data as ServiceRow);
    if (error.code !== "23505") throw error; // unique violation -> try next slug
  }
  throw new Error("Could not allocate a unique service slug.");
}

export async function setServiceStatus(
  id: string,
  status: ServiceStatus,
  client?: SupabaseClient | null
): Promise<Service> {
  const db = resolveClient(client)!;
  const { data, error } = await db.from("services").update({ status }).eq("id", id).select("*").single();
  if (error) throw error;
  return serviceFromRow(data as ServiceRow);
}
