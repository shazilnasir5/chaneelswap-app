"use client";

import { useState } from "react";

export interface FaqItem {
  q: string;
  a: React.ReactNode;
}

/**
 * Numbered FAQ accordion matching the reference mobile style:
 * bordered rows, "1. Question" text, blue circular plus button (rotates to x when open).
 */
export default function FaqAccordion({
  items,
  numbered = true,
  defaultOpen = null,
}: {
  items: FaqItem[];
  numbered?: boolean;
  defaultOpen?: number | null;
}) {
  const [open, setOpen] = useState<number | null>(defaultOpen);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={i}
            className={`overflow-hidden rounded-xl border transition-colors dv:rounded-2xl ${
              isOpen ? "faq-open" : "border-app-border bg-app-surface"
            }`}
          >
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
            >
              <span className="faq-q text-[15px] font-semibold leading-snug text-app-text">
                {numbered ? `${i + 1}. ` : ""}
                {item.q}
              </span>
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-white transition-transform duration-200"
                style={{ transform: isOpen ? "rotate(45deg)" : undefined }}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                </svg>
              </span>
            </button>
            {isOpen && (
              <div className="faq-q px-4 pb-4 text-sm leading-relaxed text-app-muted sm:px-5">{item.a}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
