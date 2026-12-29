"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { siteConfig } from "@/lib/config";
import { dealSubjectName, supportDealId, useStore } from "@/lib/store";
import { unreadInThread, useChatReadMarks } from "@/lib/chatRead";
import { useAuth } from "@/components/AuthProvider";
import DealsList, { AvatarCircle } from "@/components/DealsList";
import type { ChatMessage, Deal } from "@/lib/types";

type Tab = "chats" | "deals";

interface Thread {
  deal: Deal;
  counterpartName: string;
  counterpartSeed: string;
  subject: string;
  last: ChatMessage;
  messages: ChatMessage[];
}

function formatThreadTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  if (d.getFullYear() === now.getFullYear())
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function ChatIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinejoin="round"
        d="M21 11.5a8.5 8.5 0 01-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1121 11.5z"
      />
    </svg>
  );
}

function ReceiptIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinejoin="round"
        d="M6 3h12v18l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21V3z"
      />
      <path strokeLinecap="round" d="M9 8h6M9 12h6" />
    </svg>
  );
}

function SupportAvatar() {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2952FF]" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={siteConfig.icon} alt="" className="h-full w-full object-cover" />
    </span>
  );
}

function ChatsInner() {
  const { user, ready, db, userById } = useStore();
  const { openAuth } = useAuth();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get("tab") === "deals" ? "deals" : "chats");
  const [query, setQuery] = useState("");

  const threads = useMemo<Thread[]>(() => {
    if (!user) return [];
    const myDeals =
      user.role === "admin"
        ? db.deals
        : db.deals.filter((d) => d.buyerId === user.id || d.sellerId === user.id);
    const result: Thread[] = [];
    for (const deal of myDeals) {
      const msgs = db.messages.filter((m) => m.dealId === deal.id);
      if (msgs.length === 0) continue;
      const last = msgs.reduce((a, b) => (new Date(b.at).getTime() > new Date(a.at).getTime() ? b : a));
      const buyer = userById(deal.buyerId);
      const seller = userById(deal.sellerId);
      const counterpart = deal.buyerId === user.id ? seller : buyer;
      result.push({
        deal,
        counterpartName:
          user.role === "admin"
            ? `${buyer?.name ?? "Buyer"} → ${seller?.name ?? "Seller"}`
            : (counterpart?.name ?? "Unknown user"),
        counterpartSeed:
          user.role === "admin" ? (buyer?.avatarSeed ?? deal.buyerId) : (counterpart?.avatarSeed ?? counterpart?.id ?? deal.id),
        subject: dealSubjectName(db, deal),
        last,
        messages: msgs,
      });
    }
    return result.sort((a, b) => new Date(b.last.at).getTime() - new Date(a.last.at).getTime());
  }, [user, db, userById]);

  const chatReadMarks = useChatReadMarks(user?.id);

  const supportMessages = useMemo<ChatMessage[]>(() => {
    if (!user) return [];
    return db.messages.filter((m) => m.dealId === supportDealId(user.id));
  }, [user, db.messages]);

  const supportLast = useMemo<ChatMessage | undefined>(() => {
    if (supportMessages.length === 0) return undefined;
    return supportMessages.reduce((a, b) => (new Date(b.at).getTime() > new Date(a.at).getTime() ? b : a));
  }, [supportMessages]);

  const supportUnread = user
    ? unreadInThread(supportMessages, user.id, chatReadMarks[supportDealId(user.id)])
    : 0;

  if (!ready) {
    return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-app-muted">Loading…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-app-secondaryBg text-app-accentText">
            <ChatIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-app-text">Please sign in</h1>
          <p className="mt-2 text-sm text-app-muted">
            Sign in to see your {siteConfig.name} chats, deals and escrow support thread.
          </p>
          <button type="button" onClick={() => openAuth("signin")} className="btn-primary mt-6 w-full">
            Sign in
          </button>
          <p className="mt-4 text-sm text-app-muted">
            New to {siteConfig.name}?{" "}
            <button type="button" onClick={() => openAuth("signup")} className="link font-semibold">
              Create an account
            </button>
          </p>
        </div>
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const supportPreview = supportLast
    ? supportLast.senderId === user.id
      ? `You: ${supportLast.text}`
      : supportLast.text
    : "No messages yet";
  const supportVisible =
    !q ||
    siteConfig.supportAgentName.toLowerCase().includes(q) ||
    supportPreview.toLowerCase().includes(q) ||
    "escrow support".includes(q);
  const visibleThreads = q
    ? threads.filter(
        (t) =>
          t.counterpartName.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.last.text.toLowerCase().includes(q)
      )
    : threads;

  const tabBtn = (active: boolean, side: "left" | "right") =>
    `flex flex-1 items-center justify-center gap-2 py-3 text-[15px] font-semibold transition ${
      active
        ? `bg-[var(--selected-bg)] text-[var(--selected-text)] dark:bg-[#2952FF] dark:text-white ${side === "left" ? "rounded-r-[18px]" : "rounded-l-[18px]"}`
        : "text-app-accentText hover:brightness-110"
    }`;

  return (
    <div className="mx-auto w-full max-w-3xl md:px-6 md:py-8">
      {/* Desktop heading (mobile matches the reference: tabs sit under the header) */}
      <div className="hidden md:block">
        <nav className="mb-3 text-sm text-app-muted" aria-label="Breadcrumb">
          <Link href="/" className="link">
            Home
          </Link>{" "}
          <span aria-hidden>/</span> <span className="font-medium text-app-text">Chats</span>
        </nav>
        <h1 className="text-3xl font-extrabold tracking-tight text-app-text">Chats &amp; deals</h1>
        <p className="mt-1 text-sm text-app-muted">
          Message the other side of your deals, or talk to our escrow team — every conversation stays on{" "}
          {siteConfig.name}.
        </p>
      </div>

      {/* Chats / Deals segmented toggle */}
      <div
        role="tablist"
        aria-label="Chats or deals"
        className="flex w-full bg-app-secondaryBg md:mt-6 md:overflow-hidden md:rounded-2xl md:border md:border-app-border"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "chats"}
          onClick={() => setTab("chats")}
          className={tabBtn(tab === "chats", "left")}
        >
          <ChatIcon />
          Chats
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "deals"}
          onClick={() => setTab("deals")}
          className={tabBtn(tab === "deals", "right")}
        >
          <ReceiptIcon />
          Deals
        </button>
      </div>

      {tab === "chats" ? (
        <>
          {/* Search */}
          <div className="flex items-center gap-3 border-b border-app-border px-4 py-3 md:mt-4 md:rounded-xl md:border md:bg-app-surface md:px-4">
            <svg className="h-5 w-5 shrink-0 text-app-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search chats"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-app-text outline-none placeholder:text-app-muted"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-app-surface2 text-app-muted"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>

          {/* Thread list */}
          <div className="md:mt-4 md:overflow-hidden md:rounded-2xl md:border md:border-app-border md:bg-app-surface">
            {supportVisible && (
              <Link
                href="/chats/support"
                className="flex items-center gap-3 border-b border-app-border px-4 py-3.5 transition hover:bg-app-surface2"
              >
                <SupportAvatar />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-app-text">{siteConfig.supportAgentName}</p>
                  <p className="truncate text-sm text-app-muted">{supportPreview}</p>
                </div>
                {supportLast && (
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="text-xs text-app-muted">{formatThreadTime(supportLast.at)}</span>
                    {supportUnread > 0 && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[#2952FF]" aria-label="New message" />
                    )}
                  </span>
                )}
              </Link>
            )}

            {visibleThreads.map((t) => {
              const unread = unreadInThread(t.messages, user.id, chatReadMarks[t.deal.id]) > 0;
              const preview = t.last.senderId === user.id ? `You: ${t.last.text}` : t.last.text;
              return (
                <Link
                  key={t.deal.id}
                  href={`/chats/${t.deal.id}`}
                  className="flex items-center gap-3 border-b border-app-border px-4 py-3.5 transition last:border-b-0 hover:bg-app-surface2"
                >
                  <AvatarCircle name={t.counterpartName} seed={t.counterpartSeed} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-app-text ${unread ? "font-extrabold" : "font-bold"}`}>
                      {t.counterpartName}
                    </p>
                    <p className="truncate text-sm text-app-muted">
                      <span className="font-medium text-app-text">{t.subject}</span>
                      {" — "}
                      {preview}
                    </p>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className={`text-xs ${unread ? "font-semibold text-app-accentText" : "text-app-muted"}`}>
                      {formatThreadTime(t.last.at)}
                    </span>
                    {unread && <span className="h-2.5 w-2.5 rounded-full bg-[#2952FF]" aria-label="New message" />}
                  </span>
                </Link>
              );
            })}

            {threads.length === 0 ? (
              <p className="px-4 py-8 text-center text-[15px] text-app-muted">You don&apos;t have any chats yet</p>
            ) : (
              visibleThreads.length === 0 &&
              !supportVisible && (
                <p className="px-4 py-8 text-center text-[15px] text-app-muted">No chats match your search</p>
              )
            )}
          </div>

          <p className="hidden px-4 pt-4 text-xs text-app-muted md:block">
            Deal chats open here once a deal has messages. Use the Deals tab to open a deal room and start the
            conversation.
          </p>
        </>
      ) : (
        <div className="px-0 py-4 md:px-0 md:py-6">
          <DealsList />
          <p className="px-4 pt-4 text-center text-xs text-app-muted md:px-0">
            Looking for the full list with filters?{" "}
            <Link href="/deals" className="link font-semibold">
              Open My Deals
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-app-muted">Loading…</div>}>
      <ChatsInner />
    </Suspense>
  );
}
