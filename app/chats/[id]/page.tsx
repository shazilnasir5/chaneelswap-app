"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatUsd, siteConfig } from "@/lib/config";
import { SUPPORT_AGENT_ID, dealStatusLabels, dealSubjectName, supportDealId, useStore } from "@/lib/store";
import { markChatThreadRead } from "@/lib/chatRead";
import { useAuth } from "@/components/AuthProvider";
import { AvatarCircle, DealStatusChip } from "@/components/DealsList";
import type { ChatMessage } from "@/lib/types";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function SupportAvatar({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2952FF] ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={siteConfig.icon} alt="" className="h-full w-full object-cover" />
    </span>
  );
}

export default function ChatThreadPage({ params }: { params: { id: string } }) {
  const { user, ready, db, sendMessage, sendSupportMessage, userById } = useStore();
  const { openAuth } = useAuth();
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const firstScrollRef = useRef(true);

  const isSupport = params.id === "support";
  const deal = useMemo(
    () => (isSupport ? undefined : db.deals.find((d) => d.id === params.id)),
    [isSupport, db.deals, params.id]
  );
  const hasAccess =
    isSupport ||
    (deal !== undefined && user !== null && (user.role === "admin" || deal.buyerId === user.id || deal.sellerId === user.id));

  const threadId = user ? (isSupport ? supportDealId(user.id) : deal?.id ?? "") : "";
  const messages = useMemo<ChatMessage[]>(
    () =>
      threadId
        ? db.messages
            .filter((m) => m.dealId === threadId)
            .slice()
            .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
        : [],
    [db.messages, threadId]
  );

  // Opening the thread reads it: clear its unread badge/dot, and keep
  // clearing while new messages arrive with the thread open.
  useEffect(() => {
    if (user && threadId) markChatThreadRead(user.id, threadId);
  }, [user, threadId, messages.length]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: firstScrollRef.current ? "auto" : "smooth" });
    firstScrollRef.current = false;
  }, [messages.length, threadId]);

  if (!ready) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-app-muted">Loading…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-app-text">Please sign in</h1>
          <p className="mt-2 text-sm text-app-muted">Sign in to open this conversation on {siteConfig.name}.</p>
          <button type="button" onClick={() => openAuth("signin")} className="btn-primary mt-6 w-full">
            Sign in
          </button>
        </div>
      </div>
    );
  }

  if (!isSupport && (!deal || !hasAccess)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-app-text">Chat not found</h1>
          <p className="mt-2 text-sm text-app-muted">
            This conversation does not exist, or your account does not have access to it. Only the buyer, the seller
            and the {siteConfig.name} team can open a deal chat.
          </p>
          <Link href="/chats" className="btn-primary mt-6">
            Back to chats
          </Link>
        </div>
      </div>
    );
  }

  const subject = deal ? dealSubjectName(db, deal) : "";
  const buyer = deal ? userById(deal.buyerId) : undefined;
  const seller = deal ? userById(deal.sellerId) : undefined;
  const counterpart = deal ? (deal.buyerId === user.id ? seller : buyer) : undefined;
  const headerName = isSupport
    ? siteConfig.supportAgentName
    : user.role === "admin"
      ? `${buyer?.name ?? "Buyer"} → ${seller?.name ?? "Seller"}`
      : (counterpart?.name ?? "Unknown user");
  const headerSub = isSupport ? "Escrow support" : `${subject} · ${deal ? dealStatusLabels[deal.status] : ""}`;

  function senderName(m: ChatMessage): string {
    if (m.senderId === SUPPORT_AGENT_ID) return siteConfig.supportAgentName;
    return userById(m.senderId)?.name ?? "Unknown user";
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (isSupport) sendSupportMessage(text);
    else if (deal) sendMessage(deal.id, text);
    setDraft("");
    inputRef.current?.focus();
  }

  let lastDay = "";

  return (
    <div className="mx-auto w-full max-w-3xl md:px-6 md:py-6">
      <div className="flex h-[calc(100dvh-140px)] flex-col bg-app-surface md:h-[calc(100dvh-176px)] md:min-h-[520px] md:overflow-hidden md:rounded-2xl md:border md:border-app-border md:shadow-sm">
        {/* Thread header */}
        <div className="flex items-center gap-3 border-b border-app-border px-3 py-3 md:px-4">
          <Link
            href="/chats"
            aria-label="Back to chats"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-app-text transition hover:bg-app-surface2"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          {isSupport ? (
            <SupportAvatar />
          ) : (
            <AvatarCircle
              name={user.role === "admin" ? (buyer?.name ?? "Buyer") : (counterpart?.name ?? "User")}
              seed={user.role === "admin" ? (buyer?.avatarSeed ?? deal?.buyerId ?? "buyer") : (counterpart?.avatarSeed ?? counterpart?.id ?? deal?.id ?? "user")}
              className="h-10 w-10 text-sm"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-app-text">{headerName}</p>
            <p className="truncate text-xs text-app-muted">{headerSub}</p>
          </div>
          {deal && (
            <Link
              href={`/deals/${deal.id}`}
              className="shrink-0 rounded-full bg-app-secondaryBg px-3 py-1.5 text-xs font-semibold text-app-accentText transition hover:brightness-105"
            >
              View deal
            </Link>
          )}
        </div>

        {/* Deal summary strip / support note */}
        {deal ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-app-border bg-app-surface2 px-4 py-2.5">
            <span className="min-w-0 truncate text-sm font-semibold text-app-text">{subject}</span>
            <span className="text-sm font-extrabold text-app-text">{formatUsd(deal.price)}</span>
            <DealStatusChip status={deal.status} />
          </div>
        ) : (
          <div className="border-b border-app-border bg-app-surface2 px-4 py-2.5 text-xs text-app-muted">
            Messages here go to the {siteConfig.name} escrow team. Never share passwords or payment details outside a
            deal room.
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <p className="max-w-xs text-center text-sm leading-relaxed text-app-muted">
                {isSupport
                  ? "Ask us anything about buying, selling or escrow."
                  : "Say hello — messages here are visible to both sides and our escrow agent."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((m) => {
                const mine = m.senderId === user.id;
                const day = dayLabel(m.at);
                const showDay = day !== lastDay;
                lastDay = day;
                return (
                  <div key={m.id}>
                    {showDay && (
                      <div className="flex justify-center pb-1 pt-2">
                        <span className="rounded-full bg-app-surface2 px-3 py-1 text-[11px] font-semibold text-app-muted">
                          {day}
                        </span>
                      </div>
                    )}
                    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 sm:max-w-[75%] ${
                          mine
                            ? "rounded-br-md bg-brand-gradient text-white"
                            : "rounded-bl-md border border-app-border bg-app-surface2 text-app-text"
                        }`}
                      >
                        {!mine && (
                          <p className="mb-0.5 text-[11px] font-bold text-app-accentText">{senderName(m)}</p>
                        )}
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.text}</p>
                        <p className={`mt-1 text-right text-[10px] ${mine ? "text-white/70" : "text-app-muted"}`}>
                          {formatTime(m.at)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Composer — sits at the bottom of the column, above the mobile nav */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-app-border bg-app-surface px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:pb-3"
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isSupport ? "Message support…" : "Write a message…"}
            aria-label="Message"
            className="input min-w-0 flex-1 !rounded-full px-4"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg className="h-5 w-5 translate-x-[1px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M3.4 20.4l17.5-7.5c.8-.35.8-1.45 0-1.8L3.4 3.6c-.66-.28-1.4.2-1.4.92L2 9.1c0 .5.36.93.85 1.02L17 12 2.85 13.88A1.03 1.03 0 002 14.9l.01 4.58c0 .72.73 1.2 1.39.92z" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
