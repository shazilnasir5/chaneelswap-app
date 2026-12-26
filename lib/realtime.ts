// Realtime chat (Phase 2 Stage C) — Supabase Realtime.
//
// Two pieces, both inert in demo mode (no Supabase env vars):
//   1. Message inserts: postgres_changes on public.messages
//      filtered by chat_id. Requires the table in the
//      supabase_realtime publication — schema.sql documents the
//      two ALTER PUBLICATION lines (also in DEPLOYMENT.md).
//      RLS still applies: a user only receives messages from
//      chats they participate in (admins see all).
//   2. Typing presence: a broadcast/presence channel per chat
//      ("typing:<chatId>"), no table needed.
//
// Not yet wired into app/chats/[id]/page.tsx: that page reads
// the demo store keyed by deal id, and merging live rows into
// it needs a store ingest path (planned with the Stage A data
// wiring). The helpers below are ready for that step —
// subscribeToDealMessages() already resolves deal -> chat.
"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getChatForDeal } from "./db/chats";
import { getBrowserClient, isSupabaseConfigured } from "./db/client";
import { messageFromRow } from "./db/mappers";
import type { MessageRow } from "./db/rows";
import type { ChatMessage } from "./types";

export { isSupabaseConfigured };

/**
 * Subscribe to new messages in one chat. onMessage receives
 * the app-shape ChatMessage (dealId field carries the chat id,
 * matching lib/db/mappers messageFromRow). Returns an
 * unsubscribe function; no-op in demo mode.
 */
export function subscribeToChatMessages(
  chatId: string,
  onMessage: (message: ChatMessage) => void
): () => void {
  const db = getBrowserClient();
  if (!db || !chatId) return () => {};
  const channel = db
    .channel(`messages:${chatId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` },
      (payload) => {
        try {
          onMessage(messageFromRow(payload.new as MessageRow));
        } catch {
          /* malformed payload — ignore, history fetch still works */
        }
      }
    )
    .subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}

/**
 * Same as subscribeToChatMessages but takes a deal id and
 * resolves its chat first. Async because of the lookup;
 * resolves to a no-op unsubscribe in demo mode / no chat yet.
 */
export async function subscribeToDealMessages(
  dealId: string,
  onMessage: (message: ChatMessage) => void
): Promise<() => void> {
  if (!isSupabaseConfigured() || !dealId) return () => {};
  const chat = await getChatForDeal(dealId).catch(() => null);
  if (!chat) return () => {};
  return subscribeToChatMessages(chat.id, onMessage);
}

/**
 * Hook form: live messages for a chat. Inert in demo mode
 * (chatId null/undefined also disables it). The callback is
 * kept in a ref, so re-renders never resubscribe.
 *
 *   useRealtimeMessages(chatId, (m) => setMessages(prev =>
 *     prev.some(x => x.id === m.id) ? prev : [...prev, m]));
 */
export function useRealtimeMessages(
  chatId: string | null | undefined,
  onMessage: (message: ChatMessage) => void
): void {
  const callbackRef = useRef(onMessage);
  callbackRef.current = onMessage;
  useEffect(() => {
    if (!chatId || !isSupabaseConfigured()) return;
    return subscribeToChatMessages(chatId, (m) => callbackRef.current(m));
  }, [chatId]);
}

// ------------------------------------------------------------
// Typing presence
// ------------------------------------------------------------
export interface TypingChannel {
  /** Announce typing state to the other participants. */
  setTyping: (typing: boolean) => void;
  unsubscribe: () => void;
}

/**
 * Presence channel for "typing…" indicators in one chat.
 * onTypingChange receives the ids of OTHER users currently
 * typing. No-op channel in demo mode.
 */
export function createTypingChannel(
  chatId: string,
  userId: string,
  onTypingChange: (typingUserIds: string[]) => void
): TypingChannel {
  const db = getBrowserClient();
  if (!db || !chatId || !userId) {
    return { setTyping: () => {}, unsubscribe: () => {} };
  }
  let channel: RealtimeChannel | null = db.channel(`typing:${chatId}`, {
    config: { presence: { key: userId } },
  });
  const emit = () => {
    if (!channel) return;
    const state = channel.presenceState<{ userId: string; typing: boolean }>();
    const typing = Object.values(state)
      .flat()
      .filter((p) => p.typing && p.userId !== userId)
      .map((p) => p.userId);
    onTypingChange([...new Set(typing)]);
  };
  channel
    .on("presence", { event: "sync" }, emit)
    .on("presence", { event: "join" }, emit)
    .on("presence", { event: "leave" }, emit)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void channel?.track({ userId, typing: false, at: Date.now() });
      }
    });
  return {
    setTyping: (typing: boolean) => {
      void channel?.track({ userId, typing, at: Date.now() });
    },
    unsubscribe: () => {
      if (channel) void db.removeChannel(channel);
      channel = null;
      onTypingChange([]);
    },
  };
}

/**
 * Hook form of typing presence. Returns who else is typing
 * plus a setter for the local user's state (call with true on
 * keystroke, false on send/blur; debounce in the caller).
 * Inert in demo mode.
 */
export function useTypingPresence(
  chatId: string | null | undefined,
  userId: string | null | undefined
): { typingUserIds: string[]; setTyping: (typing: boolean) => void } {
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);
  const channelRef = useRef<TypingChannel | null>(null);
  useEffect(() => {
    if (!chatId || !userId || !isSupabaseConfigured()) return;
    const channel = createTypingChannel(chatId, userId, setTypingUserIds);
    channelRef.current = channel;
    return () => {
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, [chatId, userId]);
  return {
    typingUserIds,
    setTyping: (typing: boolean) => channelRef.current?.setTyping(typing),
  };
}
