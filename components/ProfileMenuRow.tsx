"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { artworkForSeed, siteConfig } from "@/lib/config";
import type { User } from "@/lib/types";
import { useAuth } from "./AuthProvider";

export function ChevronRight({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`${className} shrink-0 text-app-muted`} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function PencilIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.9 4.6a2.1 2.1 0 013 3L8.5 19l-4 1 1-4L16.9 4.6z"
      />
    </svg>
  );
}

/** One row in a profile menu card: label left, optional value/dot, chevron right. */
export function ProfileMenuRow({
  href,
  label,
  right,
  redDot = false,
}: {
  href: string;
  label: string;
  right?: ReactNode;
  redDot?: boolean;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-[15px] text-[15px] font-semibold text-app-text transition hover:bg-app-surface2"
    >
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span className="truncate">{label}</span>
        {redDot && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />}
      </span>
      {right}
      <ChevronRight />
    </Link>
  );
}

/** Rounded menu card grouping ProfileMenuRows with dividers. */
export function ProfileMenuCard({ children }: { children: ReactNode }) {
  return (
    <div className="card divide-y divide-app-border overflow-hidden !rounded-[20px]">{children}</div>
  );
}

/** Initial-letter avatar with a deterministic gradient from the user's avatar seed. */
export function UserAvatar({
  user,
  className = "h-[72px] w-[72px] text-[28px]",
}: {
  user: Pick<User, "name" | "avatarSeed">;
  className?: string;
}) {
  const art = artworkForSeed(user.avatarSeed);
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-extrabold text-white ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${art.from}, ${art.to})` }}
      aria-hidden="true"
    >
      {user.name.charAt(0).toUpperCase()}
    </span>
  );
}

/** 5-star row; filled stars follow the (rounded) rating, grey when unrated. */
export function Stars({ rating, className = "h-[18px] w-[18px]" }: { rating: number; className?: string }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          className={`${className} ${i <= filled ? "text-[#F79009]" : "text-app-muted/50"}`}
          fill="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3 1.1-6.4L2.6 9.3l6.5-.9L12 2.5z" />
        </svg>
      ))}
    </span>
  );
}

/** Shell for profile sub-screens: back link, H1, centered column. */
export function ProfileSubShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 md:py-10">
      <Link href="/profile" className="text-sm font-semibold text-app-accentText hover:underline">
        ← Profile
      </Link>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-app-text md:text-3xl">{title}</h1>
      <div className="mt-5 space-y-4">{children}</div>
    </div>
  );
}

/** Sign-in prompt shown to guests on profile screens. */
export function GuestSignInPrompt({ message }: { message?: string }) {
  const { openAuth } = useAuth();
  return (
    <div className="mx-auto w-full max-w-md px-4 py-16 sm:px-6">
      <div className="card p-8 text-center">
        <h1 className="text-2xl font-extrabold text-app-text">Please sign in</h1>
        <p className="mt-2 text-sm text-app-muted">
          {message ?? `Sign in to view your ${siteConfig.name} profile, deals and listings.`}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button type="button" className="btn-primary w-full !py-3" onClick={() => openAuth("signin")}>
            Sign in
          </button>
          <button type="button" className="btn-outline w-full !py-3" onClick={() => openAuth("signup")}>
            Create account
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfileLoading() {
  return <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-app-muted">Loading…</div>;
}

export function formatProfileDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
