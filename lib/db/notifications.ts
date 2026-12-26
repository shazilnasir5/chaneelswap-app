// Notifications repository.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppNotification } from "../types";
import { resolveClient } from "./client";
import { notificationFromRow } from "./mappers";
import type { NotificationRow } from "./rows";

export async function listNotifications(
  userId: string,
  opts: { unreadOnly?: boolean; limit?: number } = {},
  client?: SupabaseClient | null
): Promise<AppNotification[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 100);
  if (opts.unreadOnly) q = q.eq("read", false);
  const { data, error } = await q;
  if (error) throw error;
  return (data as NotificationRow[]).map(notificationFromRow);
}

export async function markNotificationRead(id: string, client?: SupabaseClient | null): Promise<void> {
  const db = resolveClient(client)!;
  const { error } = await db.from("notifications").update({ read: true }).eq("id", id);
  if (error) throw error;
}

export async function markAllNotificationsRead(
  userId: string,
  client?: SupabaseClient | null
): Promise<void> {
  const db = resolveClient(client)!;
  const { error } = await db
    .from("notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false);
  if (error) throw error;
}

/** Server/admin-side insert (RLS blocks regular users creating notifications for others). */
export async function createNotification(
  input: { userId: string; title: string; body?: string; link?: string; type?: string },
  client?: SupabaseClient | null
): Promise<AppNotification> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("notifications")
    .insert({
      user_id: input.userId,
      title: input.title,
      body: input.body ?? "",
      link: input.link ?? null,
      type: input.type ?? "info",
    })
    .select("*")
    .single();
  if (error) throw error;
  return notificationFromRow(data as NotificationRow);
}
