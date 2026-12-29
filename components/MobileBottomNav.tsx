"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { countUnreadChatMessages, useChatReadMarks } from "@/lib/chatRead";
import { useAuth } from "./AuthProvider";

/**
 * Mobile bottom navigation (phones only) — Channels / Sell / Services /
 * Chats / Log in (Profile when signed in), matching the reference layout.
 */
export default function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { user, db } = useStore();
  const { openAuth } = useAuth();

  // Chats badge = real unread chat messages only (deal chats + support
  // thread). Notifications have their own badge and must not light this up.
  const chatReadMarks = useChatReadMarks(user?.id);
  const unread = user ? countUnreadChatMessages(db, user.id, chatReadMarks) : 0;

  const channelsActive =
    pathname === "/" || pathname.startsWith("/listings") || pathname.startsWith("/buy") || pathname.startsWith("/channel");
  const sellActive = pathname.startsWith("/sell") || pathname.startsWith("/my-listings");
  const servicesActive = pathname.startsWith("/services");
  const chatsActive = pathname.startsWith("/chats") || pathname.startsWith("/deals");
  const profileActive = pathname.startsWith("/profile");

  const itemCls = (active: boolean) =>
    `relative flex flex-1 flex-col items-center justify-center gap-1 text-xs font-normal leading-[14px] transition ${
      active ? "text-[#111111] dark:text-[#f5f7fa]" : "text-app-muted"
    }`;

  return (
    <nav
      aria-label="Mobile navigation"
      className="mobile-nav-bg fixed inset-x-0 bottom-0 z-40 border-t border-app-border md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto flex h-[69px] max-w-md items-stretch px-3">
        <Link href="/" className={itemCls(channelsActive)} aria-current={channelsActive ? "page" : undefined}>
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <rect x="2.5" y="5" width="19" height="14" rx="4" />
            <path fill="currentColor" stroke="none" d="M10 9.3v5.4c0 .6.65.97 1.17.66l4.5-2.7a.75.75 0 000-1.32l-4.5-2.7A.75.75 0 0010 9.3z" />
          </svg>
          Channels
        </Link>

        <Link href="/sell" className={itemCls(sellActive)} aria-current={sellActive ? "page" : undefined}>
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <path strokeLinecap="round" d="M12 8v8M8 12h8" />
          </svg>
          Sell
        </Link>

        <Link href="/services" className={itemCls(servicesActive)} aria-current={servicesActive ? "page" : undefined}>
          <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <rect x="3.5" y="3.5" width="17" height="7" rx="2" />
            <rect x="3.5" y="13.5" width="17" height="7" rx="2" />
            <circle cx="7" cy="7" r="1" fill="currentColor" stroke="none" />
            <circle cx="7" cy="17" r="1" fill="currentColor" stroke="none" />
          </svg>
          Services
        </Link>

        <button
          type="button"
          onClick={() => (user ? router.push("/chats") : openAuth("signin"))}
          className={itemCls(chatsActive)}
          aria-current={chatsActive ? "page" : undefined}
        >
          <span className="relative">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path
                strokeLinejoin="round"
                d="M10 3.5h7.5A2.5 2.5 0 0120 6v4.5a2.5 2.5 0 01-2.5 2.5H15l-3.4 2.8V13H10a2.5 2.5 0 01-2.5-2.5V6A2.5 2.5 0 0110 3.5z"
              />
              <path
                strokeLinejoin="round"
                fill="var(--surface)"
                d="M6.5 9h7A2.5 2.5 0 0116 11.5V16a2.5 2.5 0 01-2.5 2.5H9.6L6 21.4v-2.9H6.5A2.5 2.5 0 014 16v-4.5A2.5 2.5 0 016.5 9z"
              />
            </svg>
            {unread > 0 && (
              <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-0.5 text-[9px] font-bold text-white">
                {unread}
              </span>
            )}
          </span>
          Chats
        </button>

        {user ? (
          <Link href="/profile" className={itemCls(profileActive)} aria-current={profileActive ? "page" : undefined}>
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="3.8" />
              <path strokeLinecap="round" d="M4.5 20c1.2-3.2 4-4.8 7.5-4.8s6.3 1.6 7.5 4.8" />
            </svg>
            Profile
          </Link>
        ) : (
          <button type="button" onClick={() => openAuth("signin")} className={itemCls(false)}>
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 4.5H6a2 2 0 00-2 2v11a2 2 0 002 2h4M15.5 8l4 4-4 4M19.5 12H9" />
            </svg>
            Log in
          </button>
        )}
      </div>
    </nav>
  );
}
