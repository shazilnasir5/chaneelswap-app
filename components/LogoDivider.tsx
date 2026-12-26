"use client";

import { siteConfig } from "@/lib/config";

/**
 * Decorative section divider: a slow infinite marquee of small, faint
 * ChaneelSwap logo marks (matches the reference strip between sections).
 * Animation pauses for prefers-reduced-motion (see globals.css).
 */
export default function LogoDivider({ className = "" }: { className?: string }) {
  const marks = Array.from({ length: 16 });
  const row = (ariaHidden: boolean) => (
    <div aria-hidden={ariaHidden} className="flex shrink-0 items-center">
      {marks.map((_, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src={siteConfig.icon}
          alt=""
          className="logo-divider-mark mx-[13px] h-[13px] w-[13px] shrink-0 rounded-[3px] sm:mx-6"
          draggable={false}
        />
      ))}
    </div>
  );
  return (
    <div className={`relative overflow-hidden py-5 ${className}`} role="presentation">
      <div className="logo-divider-track flex w-max">
        {row(false)}
        {row(true)}
      </div>
      {/* Soft edge fades */}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[var(--bg)] to-transparent" />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--bg)] to-transparent" />
    </div>
  );
}
