"use client";

import { useEffect, useState } from "react";

type Consent = "all" | "necessary" | "rejected";

export function openCookieSettings() {
  window.dispatchEvent(new Event("cs-open-cookies"));
}

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("cs-cookie-consent")) setVisible(true);
    const reopen = () => {
      setVisible(true);
      setCustomizing(true);
    };
    window.addEventListener("cs-open-cookies", reopen);
    return () => window.removeEventListener("cs-open-cookies", reopen);
  }, []);

  function choose(c: Consent) {
    localStorage.setItem("cs-cookie-consent", c);
    setVisible(false);
    setCustomizing(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] p-3 pb-[84px] sm:p-4 sm:pb-[84px] md:pb-4 lg:p-0">
      {/* Mobile/tablet: centered card (approved). Desktop (lg+): full-width
          translucent blurred bar, text left, buttons right, no close X. */}
      <div className="pop-enter mx-auto max-w-4xl rounded-2xl border border-app-border bg-app-surface p-5 shadow-2xl lg:max-w-none lg:rounded-none lg:border-0 lg:border-t lg:border-app-border lg:bg-[color-mix(in_srgb,var(--surface)_85%,transparent)] lg:p-0 lg:shadow-[0_-2px_10px_rgba(0,0,0,0.34)] lg:backdrop-blur-[8px]">
        <div className="lg:mx-auto lg:flex lg:max-w-site lg:items-center lg:gap-4 lg:px-6 lg:py-[15px]">
          <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-app-secondaryBg text-app-accentText lg:flex">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21.2 12.4A9.2 9.2 0 1111.6 2.8a3.4 3.4 0 004.3 4.3 3.4 3.4 0 005.3 5.3z"
              />
              <circle cx="8.5" cy="10" r="0.6" fill="currentColor" />
              <circle cx="12" cy="15.5" r="0.6" fill="currentColor" />
              <circle cx="16" cy="12" r="0.6" fill="currentColor" />
            </svg>
          </div>
          <div className="lg:min-w-0 lg:flex-1">
            <h3 className="text-base font-bold text-app-text lg:hidden">We value your privacy</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-app-muted lg:mt-0 lg:leading-normal lg:text-app-text">
              <span className="lg:hidden">
                ChaneelSwap uses cookies to keep you signed in, remember your theme and preferences, and understand
                how the marketplace is used. You can accept all cookies, allow only the necessary ones, or reject
                optional cookies.
              </span>
              <span className="hidden lg:inline">
                We use cookies for analytics to improve your experience.{" "}
                <a href="/privacy" className="text-[12.5px] underline underline-offset-2 hover:text-app-accentText">
                  Learn more
                </a>
              </span>
            </p>
          </div>
          {!customizing ? (
            <div className="mt-4 flex flex-wrap gap-2 lg:mt-0 lg:shrink-0 lg:flex-nowrap">
              <button
                onClick={() => choose("all")}
                className="btn-primary !py-2 lg:order-2 lg:h-[35px] lg:w-[103px] lg:!rounded-[11px] lg:!px-0 lg:!py-0 lg:!text-[12.5px]"
              >
                Accept All
              </button>
              <button
                onClick={() => setCustomizing(true)}
                className="btn-secondary !py-2 lg:order-1 lg:h-[35px] lg:w-[89px] lg:!rounded-[11px] lg:border lg:border-app-border lg:!bg-transparent lg:!px-0 lg:!py-0 lg:!text-[12.5px] lg:!font-medium lg:!text-[color:var(--text)]"
              >
                Customize
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2 lg:mt-0 lg:shrink-0 lg:flex-nowrap">
              <button
                onClick={() => choose("rejected")}
                className="btn-outline !py-2 lg:h-[35px] lg:!rounded-[11px] lg:!border-app-border lg:!px-5 lg:!py-0 lg:!text-[12.5px] lg:!font-medium lg:!text-[color:var(--text)]"
              >
                Reject All
              </button>
              <button
                onClick={() => choose("necessary")}
                className="btn-secondary !py-2 lg:h-[35px] lg:!rounded-[11px] lg:border lg:border-app-border lg:!bg-transparent lg:!px-5 lg:!py-0 lg:!text-[12.5px] lg:!font-medium lg:!text-[color:var(--text)]"
              >
                Accept Only Necessary
              </button>
              <button
                onClick={() => choose("all")}
                className="btn-primary !py-2 lg:h-[35px] lg:w-[103px] lg:!rounded-[11px] lg:!px-0 lg:!py-0 lg:!text-[12.5px]"
              >
                Accept All
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
