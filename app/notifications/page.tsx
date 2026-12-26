"use client";

import Link from "next/link";
import { useState } from "react";
import { siteConfig } from "@/lib/config";
import { useStore } from "@/lib/store";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function NotificationsPage() {
  const { user, ready, db, markAllRead, markRead } = useStore();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-500">Loading…</div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Please sign in</h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to see your {siteConfig.name} notifications.
          </p>
          <Link href="/login" className="btn-primary mt-6">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  const all = db.notifications
    .filter((n) => n.userId === user.id)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const unreadCount = all.filter((n) => !n.read).length;
  const notifications = filter === "unread" ? all.filter((n) => !n.read) : all;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            {unreadCount === 0
              ? "You are all caught up."
              : `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.`}
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={markAllRead} disabled={unreadCount === 0}>
          Mark all as read
        </button>
      </div>

      <div className="mt-6 flex gap-2">
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={
              filter === f
                ? "rounded-lg border border-[var(--selected-border)] bg-[var(--selected-bg)] px-4 py-2 text-sm font-semibold text-[var(--selected-text)] dark:border-transparent dark:bg-brand-gradient dark:text-white dark:shadow-sm"
                : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            }
          >
            {f === "all" ? `All (${all.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {notifications.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">
            {filter === "unread" ? "No unread notifications" : "Nothing here yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-500">
            {filter === "unread"
              ? "You have read everything. New updates about your deals, listings and verification will appear here."
              : "Updates about your deals, listings and verification will appear here as soon as something happens."}
          </p>
          <Link href="/listings" className="btn-primary mt-6">
            Browse channels
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {notifications.map((n) => (
            <li
              key={n.id}
              className={`card p-5 ${n.read ? "" : "border-brand-blue/40 bg-blue-50/60"}`}
            >
              <div className="flex items-start gap-3">
                {!n.read && (
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-blue" aria-label="Unread" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className={`text-sm ${n.read ? "font-semibold text-slate-800" : "font-bold text-slate-900"}`}>
                      {n.title}
                    </h2>
                    {!n.read && <span className="badge bg-brand-gradient text-white">New</span>}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-4">
                    <span className="text-xs text-slate-400">{formatDateTime(n.at)}</span>
                    {n.link && (
                      <Link
                        href={n.link}
                        className="text-sm font-semibold text-brand-blue hover:underline"
                        onClick={() => markRead(n.id)}
                      >
                        Open
                      </Link>
                    )}
                    {!n.read && (
                      <button
                        type="button"
                        className="text-sm font-semibold text-slate-500 hover:underline"
                        onClick={() => markRead(n.id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
