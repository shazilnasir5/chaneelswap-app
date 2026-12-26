"use client";

import { siteConfig } from "@/lib/config";

/** Google "G" mark (multicolor). */
export function GoogleG({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.1 3.7-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5l-3.9 3C3.3 21.3 7.3 24 12 24z" />
      <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4l-3.9-3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l3.9-3z" />
      <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l3.9 3c.9-2.8 3.6-4.9 6.8-4.9z" />
    </svg>
  );
}

/** Black pill "Add to Preferred Sources" button (Google Preferred Sources). */
export function PreferredSourcesButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={siteConfig.preferredSourcesUrl}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center justify-center gap-2.5 rounded-full border border-[#3a3a3a] bg-black px-5 py-3.5 text-[15px] font-semibold text-white transition hover:brightness-125 ${className}`}
    >
      <GoogleG />
      Add to Preferred Sources
    </a>
  );
}

/** Telegram round icon button. */
export function TelegramButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={siteConfig.telegramUrl}
      target="_blank"
      rel="noreferrer"
      aria-label="Telegram community"
      className={`flex h-10 w-10 items-center justify-center rounded-full bg-[#229ED9] text-white transition hover:brightness-110 ${className}`}
    >
      <svg className="h-5 w-5 -translate-x-[1px] translate-y-[1px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path d="M21.9 4.4L19 19.1c-.2 1-.8 1.2-1.7.8l-4.6-3.4-2.2 2.1c-.3.3-.5.5-1 .5l.4-4.7 8.5-7.7c.4-.3-.1-.5-.6-.2L7.4 12.8 2.9 11.4c-1-.3-1-1 .2-1.4L20.5 3.3c.8-.3 1.5.2 1.4 1.1z" />
      </svg>
    </a>
  );
}
