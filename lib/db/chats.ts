// Chats/messages repository (deal chats + support thread).
// Realtime subscriptions are Stage 9; this is plain CRUD.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage } from "../types";
import { resolveClient } from "./client";
import { messageFromRow } from "./mappers";
import type { ChatParticipantRow, ChatRow, MessageRow } from "./rows";

export interface ChatWithParticipants extends ChatRow {
  participants: ChatParticipantRow[];
}

export async function listMyChats(userId: string, client?: SupabaseClient | null): Promise<ChatRow[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  const { data: mine, error } = await db
    .from("chat_participants")
    .select("chat_id")
    .eq("user_id", userId);
  if (error) throw error;
  const ids = (mine as { chat_id: string }[]).map((r) => r.chat_id);
  if (ids.length === 0) return [];
  const { data, error: err2 } = await db
    .from("chats")
    .select("*")
    .in("id", ids)
    .order("updated_at", { ascending: false });
  if (err2) throw err2;
  return data as ChatRow[];
}

export async function getChatForDeal(dealId: string, client?: SupabaseClient | null): Promise<ChatRow | null> {
  const db = resolveClient(client, false);
  if (!db) return null;
  const { data, error } = await db.from("chats").select("*").eq("deal_id", dealId).maybeSingle();
  if (error) throw error;
  return (data as ChatRow) ?? null;
}

export async function listMessages(
  chatId: string,
  opts: { limit?: number; before?: string } = {},
  client?: SupabaseClient | null
): Promise<ChatMessage[]> {
  const db = resolveClient(client, false);
  if (!db) return [];
  let q = db
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 200);
  if (opts.before) q = q.lt("created_at", opts.before);
  const { data, error } = await q;
  if (error) throw error;
  return (data as MessageRow[]).map(messageFromRow).reverse();
}

export async function sendMessage(
  chatId: string,
  senderId: string,
  body: string,
  client?: SupabaseClient | null
): Promise<ChatMessage> {
  const db = resolveClient(client)!;
  const { data, error } = await db
    .from("messages")
    .insert({ chat_id: chatId, sender_id: senderId, body: body.trim() })
    .select("*")
    .single();
  if (error) throw error;
  return messageFromRow(data as MessageRow);
}

export async function markChatRead(
  chatId: string,
  userId: string,
  client?: SupabaseClient | null
): Promise<void> {
  const db = resolveClient(client)!;
  const { error } = await db
    .from("chat_participants")
    .update({ last_read_at: new Date().toISOString() })
    .eq("chat_id", chatId)
    .eq("user_id", userId);
  if (error) throw error;
}
