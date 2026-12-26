"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { formatUsd, siteConfig } from "@/lib/config";
import { useAuth } from "./AuthProvider";
import { useTheme, type ThemeChoice } from "./ThemeProvider";
import { useToast } from "./Toast";
import { GoogleG, PreferredSourcesButton, TelegramButton } from "./PreferredSources";

export function Logo({ dark = false, compact = false, large = false }: { dark?: boolean; compact?: boolean; large?: boolean }) {
  // Mobile (<lg) lockup matches the reference (~184x46: 46px mark,
  // larger wordmark, grey subtitle). `compact` shrinks it below lg for
  // the logged-in header so the balance pill + EN + hamburger fit;
  // desktop (lg+) sizing is identical in both variants.
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={siteConfig.icon}
        alt={siteConfig.name}
        className={`${
          large ? "h-[54px] w-[54px]" : compact ? "h-10 w-10" : "h-[46px] w-[46px]"
        } rounded-[10px] lg:h-10 lg:w-8 lg:rounded-none lg:object-contain`}
      />
      <span className="leading-tight">
        <span
          className={`block whitespace-nowrap font-bold tracking-tight lg:text-[23px] lg:font-medium lg:leading-[26px] lg:tracking-normal ${
            large ? "text-[24px] leading-[28px]" : compact ? "text-[18px] leading-[21px]" : "text-[20px] leading-[24px]"
          } ${dark ? "text-white" : "text-app-text"}`}
        >
          Chaneel<span className="text-app-accentText lg:text-inherit">Swap</span>
        </span>
        <span
          className={`block font-medium text-app-muted lg:text-[12px] lg:font-normal lg:leading-[14px] ${
            large ? "text-[13px] leading-[16px]" : compact ? "text-[10px] leading-[12px]" : "text-[12px] leading-[15px]"
          }`}
        >
          YouTube Marketplace
        </span>
      </span>
    </Link>
  );
}

const drawerLinks = [
  { href: "/seller-rating", label: "Top sellers" },
  { href: "/reviews", label: "Reviews" },
  { href: "/escrow", label: "Escrow Service" },
  { href: "/fees", label: "Fees" },
  { href: "/due-diligence", label: "Due Diligence Report" },
  { href: "/faq", label: "FAQ" },
  { href: "/tools", label: "Tools" },
  { href: "/join-network", label: "Join MCN" },
  { href: "/ambassador-program", label: "Ambassador Program" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "About" },
];

// Desktop hamburger dropdown: same destinations as the drawer minus
// "Tools" (it already sits in the center nav on desktop).
const desktopMenuLinks = drawerLinks.filter((l) => l.href !== "/tools");

const themeChoices: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
  {
    value: "light",
    label: "Light",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="4" />
        <path strokeLinecap="round" d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5 5l1.6 1.6M17.4 17.4L19 19M19 5l-1.6 1.6M6.6 17.4L5 19" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Dark",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinejoin="round" d="M20.5 14.5A8.5 8.5 0 119.5 3.5a7 7 0 0011 11z" />
      </svg>
    ),
  },
  {
    value: "system",
    label: "System",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <rect x="3" y="4.5" width="18" height="12" rx="2" />
        <path strokeLinecap="round" d="M9.5 20.5h5M12 16.5v4" />
      </svg>
    ),
  },
];

const uiLanguages = [
  { code: "AR", name: "العربية" },
  { code: "ZH-HANS", name: "简体中文" },
  { code: "ZH-HANT", name: "繁體中文" },
  { code: "EN", name: "English" },
  { code: "ID", name: "Bahasa Indonesia" },
  { code: "JA", name: "日本語" },
  { code: "KO", name: "한국어" },
  { code: "PT", name: "Português" },
  { code: "RU", name: "Русский" },
  { code: "ES", name: "Español" },
  { code: "TR", name: "Türkçe" },
  { code: "VI", name: "Tiếng Việt" },
].sort((a, b) => a.name.localeCompare(b.name, "und"));

export default function Header() {
  const { user, db, logout } = useStore();
  const { openAuth } = useAuth();
  const { choice, setChoice } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  // Detail pages (someone's channel / service / account): reference mobile
  // header drops the site logo — back chevron left, EN + hamburger right.
  const isChannelDetail =
    (pathname?.startsWith("/channel/") ?? false) ||
    /^\/services\/[^/]+\/[^/]+/.test(pathname ?? "") ||
    (pathname?.startsWith("/user/") ?? false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Desktop (lg+) hamburger dropdown panel; the drawer above stays
  // mobile/tablet only.
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [lang, setLang] = useState("EN");
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("chaneelswap:language");
      if (saved && uiLanguages.some((language) => language.code === saved)) setLang(saved);
    } catch {}
  }, []);

  // Hide the header while scrolling down, reveal it on scroll up.
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y > 90 && y > lastY + 4) setHeaderHidden(true);
        else if (y < lastY - 4 || y <= 90) setHeaderHidden(false);
        lastY = y;
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const langRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const unread = user ? db.notifications.filter((n) => n.userId === user.id && !n.read).length : 0;

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserMenuOpen(false);
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        menuButtonRef.current &&
        !menuButtonRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    // Drawer is mobile/tablet only; never lock scroll at desktop widths.
    document.body.style.overflow = drawerOpen && window.innerWidth < 1024 ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const navLink =
    "whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium text-app-text transition hover:text-app-accentText lg:inline-flex lg:h-[29px] lg:items-center lg:px-0 lg:py-0 lg:text-[13px] xl:text-sm";

  return (
    <>
      <header
        className="sticky top-0 z-40 bg-app-surface transition-transform duration-300 will-change-transform"
        style={{
          // Keep the header visible while the drawer or the desktop
          // dropdown is open so the panel is never stranded.
          transform: headerHidden && !drawerOpen && !menuOpen ? "translateY(-100%)" : "translateY(0)",
        }}
      >
        <div className="relative mx-auto flex h-14 max-w-site items-center gap-3 px-5 sm:px-6 lg:h-[56px] lg:gap-3.5">
          {/* Channel detail (mobile/tablet): back arrow far left, like reference */}
          {isChannelDetail && (
            <button
              onClick={() => router.back()}
              className="flex h-9 w-9 shrink-0 items-center justify-center text-[#135DFB] transition hover:brightness-110 dark:text-[#6FA2FF] lg:hidden"
              aria-label="Back"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
              </svg>
            </button>
          )}
          {/* Tablet (md–lg): existing drawer trigger with "Menu" word */}
          <button
            onClick={() => setDrawerOpen(true)}
            className={`hidden shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-app-text transition hover:bg-app-surface2 md:flex lg:hidden ${isChannelDetail ? "md:hidden" : ""}`}
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
            <span className="hidden sm:inline">Menu</span>
          </button>

          {/* Desktop (lg+): icon-only hamburger, top-left before the logo;
              lines morph to an X while the dropdown is open */}
          <button
            ref={menuButtonRef}
            onClick={() => setMenuOpen((v) => !v)}
            className="hidden h-7 w-7 shrink-0 flex-col items-center justify-center gap-[5px] text-app-text transition hover:text-app-accentText lg:flex"
            aria-label="Menu"
            aria-expanded={menuOpen}
          >
            <span
              className={`block h-0.5 w-6 rounded-full bg-current transition-all duration-200 ${
                menuOpen ? "translate-y-[7px] rotate-45" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded-full bg-current transition-all duration-200 ${
                menuOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block h-0.5 w-6 rounded-full bg-current transition-all duration-200 ${
                menuOpen ? "-translate-y-[7px] -rotate-45" : ""
              }`}
            />
          </button>

          {/* Desktop dropdown panel: floating, anchored under the header at
              the container's left edge, no backdrop */}
          {menuOpen && (
            <div
              ref={menuRef}
              className="pop-enter absolute left-6 top-[calc(100%+1px)] z-50 hidden w-[196px] rounded-[10px] border border-app-border bg-app-surface py-1.5 shadow-xl lg:block"
            >
              <nav>
                {desktopMenuLinks.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2 text-sm font-normal leading-5 text-app-text transition hover:bg-app-surface2 hover:text-app-accentText"
                  >
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-1.5 flex items-center justify-between border-t border-app-border px-4 py-2">
                <span className="text-sm text-app-text">Theme</span>
                <div
                  className="flex items-center gap-0.5 rounded-lg bg-app-surface2 p-0.5"
                  role="radiogroup"
                  aria-label="Theme"
                >
                  {themeChoices.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      role="radio"
                      aria-checked={choice === t.value}
                      aria-label={`${t.label} theme`}
                      title={t.label}
                      onClick={() => setChoice(t.value)}
                      className={`flex h-7 w-8 items-center justify-center rounded-md transition [&>svg]:h-4 [&>svg]:w-4 ${
                        choice === t.value
                          ? "bg-[var(--selected-toggle-bg)] text-[var(--selected-text)] dark:bg-[#2952FF] dark:text-white"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t.icon}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-app-border px-4 py-2 [&>a]:h-7 [&>a]:w-7 [&>a>svg]:h-4 [&>a>svg]:w-4">
                <TelegramButton />
              </div>
            </div>
          )}

          {/* Mobile: logo centered for guests; logged in it sits left in-flow so the balance pill never overlaps it (reference).
              On detail pages the logo is removed below dv/900px (reference mobile);
              desktop view (900px+) shows it centered, lg+ static in-flow. */}
          <div
            className={
              isChannelDetail
                ? "absolute left-1/2 -translate-x-1/2 max-dv:hidden lg:static lg:translate-x-0"
                : `md:static md:translate-x-0 ${
                    user
                      ? "static shrink-0"
                      : "absolute left-1/2 -translate-x-1/2 max-md:-translate-x-[calc(50%+30px)]"
                  }`
            }
          >
            <Logo compact={!!user} />
          </div>

          <nav className="ml-2 hidden items-center gap-1 lg:ml-4 lg:flex lg:gap-2.5 xl:ml-[70px] xl:gap-5">
            <Link href="/" className={navLink}>Buy Channels</Link>
            <Link href="/start-selling" className={navLink}>Start Selling</Link>
            <Link href="/services" className={navLink}>Buy Services</Link>
            <button
              className={navLink}
              onClick={() => (user ? router.push("/deals") : openAuth("signin"))}
            >
              Chats &amp; Deals
            </button>
            <Link href="/tools" className={navLink}>Tools</Link>
            <Link href="/join-network" className={navLink}>MCN</Link>
            <a
              href={siteConfig.preferredSourcesUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#8e918f] bg-[#131314] px-2.5 text-[10.5px] font-medium text-white transition hover:brightness-125 xl:inline-flex"
            >
              Add to
              <GoogleG className="h-3.5 w-3.5" />
            </a>
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            {user && (
              <Link
                href="/profile/balance"
                className="shrink-0 rounded-full bg-[#2952FF] px-3 py-1.5 text-[13px] font-bold text-white transition hover:brightness-110 lg:inline-flex lg:h-[31px] lg:items-center lg:px-3.5 lg:py-0 lg:text-[12.5px]"
                aria-label={`Balance ${formatUsd(user.balance)}`}
              >
                {formatUsd(user.balance)}
              </Link>
            )}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen((v) => !v)}
                className="flex items-center gap-1.5 rounded-[10px] px-2 py-2 text-sm font-semibold text-app-accentText transition hover:bg-app-surface2 max-md:bg-app-secondaryBg md:px-2.5 md:text-app-text lg:h-8 lg:w-[51px] lg:justify-center lg:gap-1 lg:rounded-[10px] lg:px-0 lg:py-0 lg:text-[12.5px] lg:text-app-accentText"
                aria-label="Select language"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
                </svg>
                <span className={user ? "max-sm:hidden" : ""}>{lang}</span>
              </button>
              {langOpen && (
                <div className="pop-enter absolute right-0 top-full z-50 mt-1 w-52 rounded-xl border border-app-border bg-app-surface p-1.5 shadow-xl">
                  {uiLanguages.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLang(l.code);
                        try { localStorage.setItem("chaneelswap:language", l.code); } catch {}
                        setLangOpen(false);
                        if (l.code !== "EN") toast("Language preference saved. Some interface text is currently English.", "info");
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-app-surface2 ${
                        lang === l.code ? "font-semibold text-app-accentText" : "text-app-text"
                      }`}
                    >
                      <span>{l.name}</span>
                      <span className="text-xs text-app-muted">{l.code}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile hamburger — dark rounded square like the reference */}
            <button
              onClick={() => setDrawerOpen(true)}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-app-secondaryBg text-[#135DFB] transition hover:brightness-110 dark:text-[#6FA2FF] ${isChannelDetail ? "lg:hidden" : "md:hidden"}`}
              aria-label="Open menu"
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            {user ? (
              <>
                <Link
                  href="/notifications"
                  className="relative hidden rounded-lg p-2 text-app-text transition hover:bg-app-surface2 md:block"
                  aria-label="Notifications"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  {unread > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </Link>
                <div className="relative" ref={userRef}>
                  <button
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="flex items-center gap-2 rounded-lg px-0.5 py-1.5 transition hover:bg-app-surface2 md:px-2"
                  >
                    <svg className="h-7 w-7 text-[#6FA2FF]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="8" r="4" />
                      <path strokeLinecap="round" d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
                    </svg>
                  </button>
                  {userMenuOpen && (
                    <div className="pop-enter absolute right-0 top-full z-50 mt-1 w-56 rounded-xl border border-app-border bg-app-surface p-1.5 shadow-xl">
                      <p className="px-3 py-2 text-xs text-app-muted">
                        {user.email} · <span className="capitalize">{user.role}</span>
                      </p>
                      {[
                        { href: "/profile", label: "My profile" },
                        { href: "/deals", label: "Chats & Deals" },
                        { href: "/my-listings", label: "My listings" },
                        { href: "/kyc", label: "Verification (KYC)" },
                        ...(user.role === "admin" ? [{ href: "/admin", label: "Admin panel" }] : []),
                      ].map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setUserMenuOpen(false)}
                          className="block rounded-lg px-3 py-2 text-sm text-app-text transition hover:bg-app-surface2"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <button
                        onClick={() => {
                          logout();
                          setUserMenuOpen(false);
                          router.push("/");
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50 dark:hover:bg-[#3A1A1A]"
                      >
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className={`hidden items-center gap-2 ${isChannelDetail ? "lg:flex" : "md:flex"}`}>
                <button
                  onClick={() => openAuth("signin")}
                  className="btn-outline whitespace-nowrap !px-3 !py-2 !text-xs sm:!px-4 sm:!text-sm lg:h-[31px] lg:w-[82px] lg:!rounded-[11px] lg:!border-[#135DFB] lg:!px-0 lg:!py-0 lg:!text-[12.5px] lg:!font-medium"
                >
                  Log In
                </button>
                <button
                  onClick={() => openAuth("signup")}
                  className="btn-primary whitespace-nowrap !px-3 !py-2 !text-xs sm:!px-4 sm:!text-sm lg:h-[31px] lg:w-[82px] lg:!rounded-[11px] lg:!px-0 lg:!py-0 lg:!text-[12.5px]"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>

        <nav className={`hidden items-center gap-1 overflow-x-auto px-3 py-1.5 lg:hidden ${isChannelDetail ? "" : "md:flex"}`}>
          <Link href="/" className={navLink}>Buy Channels</Link>
          <Link href="/start-selling" className={navLink}>Start Selling</Link>
          <Link href="/services" className={navLink}>Buy Services</Link>
          <Link href="/tools" className={navLink}>Tools</Link>
          <Link href="/join-network" className={navLink}>MCN</Link>
        </nav>
      </header>

      {/* Menu dropdown — drops down from the top like the reference
          (never slides in from the left); desktop (lg+) uses the
          dropdown panel in the header instead */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[80] max-md:bottom-[30px] lg:hidden">
          <button aria-label="Close menu" onClick={() => setDrawerOpen(false)} className="fade-enter absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
          <aside className="dropdown-enter absolute inset-x-0 top-0 flex max-h-full w-full flex-col overflow-y-auto rounded-b-[24px] bg-app-surface shadow-2xl md:inset-x-auto md:right-4 md:top-16 md:max-h-[calc(100dvh-80px)] md:w-[380px] md:rounded-2xl md:border md:border-app-border">
            {/* Drawer top bar: X left, logo centered, EN + hamburger right */}
            <div className="relative flex h-14 shrink-0 items-center justify-between px-4">
              <button
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center text-[#135DFB] transition hover:brightness-110 dark:text-[#6FA2FF]"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 max-md:-translate-x-[calc(50%+15px)] md:static md:translate-x-0">
                <Logo />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setDrawerOpen(false);
                    setLangOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-[10px] bg-app-secondaryBg px-2 py-2 text-sm font-semibold text-app-accentText transition hover:bg-app-surface2"
                  aria-label="Select language"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
                  </svg>
                  {lang}
                </button>
                <button
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center text-[#135DFB] transition hover:brightness-110 dark:text-[#6FA2FF]"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Auth buttons */}
            <div className="flex gap-3 px-[26px] pt-2">
              {user ? (
                <>
                  <Link href="/profile" onClick={() => setDrawerOpen(false)} className="btn-primary h-10 flex-1 !py-0">
                    My profile
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setDrawerOpen(false);
                      router.push("/");
                    }}
                    className="btn-outline h-10 flex-1 !py-0"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuth("signin");
                    }}
                    className="btn-primary h-10 flex-1 !py-0"
                  >
                    Log in
                  </button>
                  <button
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuth("signup");
                    }}
                    className="btn-outline h-10 flex-1 !py-0"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>

            {/* Menu rows */}
            <nav className="flex-1 px-[26px] pb-1 pt-2">
              {drawerLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setDrawerOpen(false)}
                  className="flex h-11 items-center justify-between text-base font-semibold text-app-text transition hover:text-app-accentText"
                >
                  {l.href === "/escrow" ? "Escrow service" : l.label}
                  <svg className="h-4 w-4 shrink-0 text-app-muted" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              ))}

              {/* Theme segmented control */}
              <div className="flex h-11 items-center justify-between">
                <span className="text-base font-semibold text-app-text">Theme</span>
                <div className="flex items-center gap-0.5 rounded-[10px] border border-app-border bg-app-surface2 p-0.5" role="radiogroup" aria-label="Theme">
                  {themeChoices.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      role="radio"
                      aria-checked={choice === t.value}
                      aria-label={`${t.label} theme`}
                      title={t.label}
                      onClick={() => setChoice(t.value)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg transition [&>svg]:h-[18px] [&>svg]:w-[18px] ${
                        choice === t.value
                          ? "bg-[var(--selected-toggle-bg)] text-[var(--selected-text)] dark:bg-[#2952FF] dark:text-white"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t.icon}
                    </button>
                  ))}
                </div>
              </div>
            </nav>

            <div className="px-[26px] pb-5 pt-3">
              <PreferredSourcesButton className="w-full max-lg:!h-10 max-lg:!border-[#d9dfe8] max-lg:!bg-white max-lg:!py-0 max-lg:!text-[15px] max-lg:!text-[#111111] dark:max-lg:!border-[#3a3a3a] dark:max-lg:!bg-[#111214] dark:max-lg:!text-white" />
              <TelegramButton className="mt-4 max-lg:!h-7 max-lg:!w-7 max-lg:[&>svg]:!h-4 max-lg:[&>svg]:!w-4" />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
