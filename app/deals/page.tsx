"use client";

import Link from "next/link";
import { useState } from "react";
import { siteConfig } from "@/lib/config";
import { useStore } from "@/lib/store";
import { useAuth } from "@/components/AuthProvider";
import DealsList, { dealMatchesFilter, type DealListFilter } from "@/components/DealsList";

const FILTERS: { id: DealListFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export default function DealsPage() {
  const { user, ready, db } = useStore();
  const { openAuth } = useAuth();
  const [filter, setFilter] = useState<DealListFilter>("all");

  if (!ready) {
    return <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-app-muted">Loading…</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="card p-8 text-center">
          <h1 className="text-2xl font-extrabold text-app-text">Please sign in</h1>
          <p className="mt-2 text-sm text-app-muted">
            Sign in to see your {siteConfig.name} deals and escrow progress.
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

  const deals =
    user.role === "admin"
      ? db.deals
      : db.deals.filter((d) => d.buyerId === user.id || d.sellerId === user.id);
  const countFor = (f: DealListFilter) => deals.filter((d) => dealMatchesFilter(d, f)).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 md:py-10">
      <nav className="mb-3 text-sm text-app-muted" aria-label="Breadcrumb">
        <Link href="/" className="link">
          Home
        </Link>{" "}
        <span aria-hidden>/</span>{" "}
        <span className="font-medium text-app-text">{user.role === "admin" ? "All Deals" : "My Deals"}</span>
      </nav>

      <h1 className="text-3xl font-extrabold tracking-tight text-app-text">
        {user.role === "admin" ? "All deals" : "My Deals"}
      </h1>
      <p className="mt-1 text-sm text-app-muted">
        Every deal is protected by escrow — open a deal to see its progress, next step and chat.
      </p>

      {/* Status filter chips */}
      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Filter deals by status">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-[var(--selected-text)] dark:border-transparent dark:bg-[#2952FF] dark:text-white"
                  : "border-app-border bg-app-surface text-app-text hover:border-[#2952FF]"
              }`}
            >
              {f.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                  active ? "bg-white/60 text-[var(--selected-text)] dark:bg-white/25 dark:text-white" : "bg-app-surface2 text-app-muted"
                }`}
              >
                {countFor(f.id)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="-mx-4 mt-4 sm:mx-0 md:mt-6">
        <DealsList filter={filter} />
      </div>

      <p className="mt-6 text-center text-xs text-app-muted">
        Prefer the chat view?{" "}
        <Link href="/chats?tab=deals" className="link font-semibold">
          Open Chats &amp; deals
        </Link>
      </p>
    </div>
  );
}
