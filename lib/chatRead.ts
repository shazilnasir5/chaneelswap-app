"use client";

// Per-thread chat read tracking for the signed-in user's own chats
// (deal chats + their support thread), mirroring the admin support
// read-marks pattern: last-read time per thread in localStorage,
// keyed by user id so accounts on one browser stay separate.

import { useEffect, useState } from "react";
import type { ChatMessage, Deal } from "./types";

export type ChatReadMarks = Record<string, string>;

const EVENT = "chaneelswap-chat-read";

function storageKey(userId: string): string {
  return `chaneelswap-chat-read-${userId}`;
}

export function getChatReadMarks(userId: string): ChatReadMarks {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (raw) return JSON.parse(raw) as ChatReadMarks;
  } catch {
    // storage unavailable — unread falls back to "after my last reply"
  }
  return {};
}

/** Mark a thread read up to now (never moves backwards). */
export function markChatThreadRead(userId: string, threadId: string): void {
  if (!userId || !threadId) return;
  try {
    const marks = getChatReadMarks(userId);
    const at = new Date().toISOString();
    if (marks[threadId] && marks[threadId] >= at) return;
    marks[threadId] = at;
    window.localStorage.setItem(storageKey(userId), JSON.stringify(marks));
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { userId } }));
  } catch {
    // ignore storage failures
  }
}

/** Reactive read marks for a user; updates on mark + cross-tab writes. */
export function useChatReadMarks(userId: string | null | undefined): ChatReadMarks {
  const [marks, setMarks] = useState<ChatReadMarks>({});
  useEffect(() => {
    if (!userId) {
      setMarks({});
      return;
    }
    const load = () => setMarks(getChatReadMarks(userId));
    load();
    const onEvent = (e: Event) => {
      if ((e as CustomEvent).detail?.userId === userId) load();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey(userId)) load();
    };
    window.addEventListener(EVENT, onEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, onEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [userId]);
  return marks;
}

/**
 * Unread incoming messages in one thread. Own messages never count.
 * Anything at or before the later of (last time the thread was opened,
 * my own last message in it) counts as read — replying implies the
 * earlier messages were seen, so old threads don't light up forever.
 */
export function unreadInThread(
  messages: ChatMessage[],
  userId: string,
  readAt: string | undefined
): number {
  let after = readAt ?? "";
  for (const m of messages) {
    if (m.senderId === userId && m.at > after) after = m.at;
  }
  return messages.filter((m) => m.senderId !== userId && m.at > after).length;
}

/**
 * Total unread chat messages for the Chats badge: the user's own deal
 * chats (buyer or seller) plus their own support thread. Notifications
 * are NOT chat messages and never count here.
 */
export function countUnreadChatMessages(
  db: { messages: ChatMessage[]; deals: Deal[] },
  userId: string,
  marks: ChatReadMarks
): number {
  const threadIds = new Set<string>([`support:${userId}`]);
  for (const deal of db.deals) {
    if (deal.buyerId === userId || deal.sellerId === userId) threadIds.add(deal.id);
  }
  const byThread = new Map<string, ChatMessage[]>();
  for (const m of db.messages) {
    if (!threadIds.has(m.dealId)) continue;
    const list = byThread.get(m.dealId);
    if (list) list.push(m);
    else byThread.set(m.dealId, [m]);
  }
  let total = 0;
  for (const [threadId, messages] of byThread) {
    total += unreadInThread(messages, userId, marks[threadId]);
  }
  return total;
}
