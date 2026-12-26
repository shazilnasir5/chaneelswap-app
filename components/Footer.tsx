"use client";

import Link from "next/link";
import { siteConfig } from "@/lib/config";
import { Logo } from "./Header";
import { openCookieSettings } from "./CookieBanner";
import { PreferredSourcesButton, TelegramButton } from "./PreferredSources";

const columns: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Marketplace",
    links: [
      { href: "/", label: "Buy channels" },
      { href: "/start-selling", label: "Start selling" },
      { href: "/services", label: "Buy services" },
      { href: "/seller-rating", label: "Top sellers" },
      { href: "/reviews", label: "Reviews" },
    ],
  },
  {
    title: "Safety & Fees",
    links: [
      { href: "/escrow", label: "Escrow service" },
      { href: "/fees", label: "Fees" },
      { href: "/due-diligence", label: "Due diligence report" },
      { href: "/how-to-buy", label: "How to buy" },
      { href: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/blog", label: "Blog" },
      { href: "/join-network", label: "Join MCN" },
      { href: "/ambassador-program", label: "Ambassador program" },
      { href: "/tools", label: "Tools & calculators" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="footer-pattern mt-6 bg-app-footer text-app-text lg:mt-0">
      <div className="mx-auto max-w-site px-4 py-8 sm:px-6 lg:flex lg:min-h-[332px] lg:flex-col lg:py-[14px]">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-[1fr_379px] lg:gap-0">
          {/* Brand + contact block. On desktop the wrapper dissolves (lg:contents)
              so the logo sits top-left and Contact Us becomes the right block,
              matching the reference footer; mobile/tablet stack is unchanged. */}
          <div className="lg:contents">
            <div>
              <Logo large />
            </div>
            <div>
              <h3 className="mt-6 text-[28px] font-semibold leading-[34px] tracking-tight text-app-text lg:mt-0 lg:text-[17.66px] lg:leading-[21px] lg:tracking-normal">Contact Us</h3>
              <div className="mt-3 space-y-1 text-[15px] leading-relaxed lg:mt-3.5 lg:space-y-0 lg:text-[14.126px] lg:leading-[21px]">
                <p className="font-bold text-app-text lg:font-medium">{siteConfig.companyName}</p>
                <p className="text-app-muted">{siteConfig.companyAddress}</p>
              </div>
              <p className="mt-4 lg:mt-3.5">
                <a href={`mailto:${siteConfig.supportEmail}`} className="inline-flex items-center gap-2.5 text-[15px] font-medium text-app-text transition hover:text-app-accentText lg:gap-2 lg:text-[14.126px] lg:font-normal lg:leading-[21px]">
                  <svg className="h-5 w-5 shrink-0 lg:h-[18px] lg:w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <rect x="3" y="5.5" width="18" height="13" rx="2" />
                    <path strokeLinejoin="round" d="M4 7l8 6 8-6" />
                  </svg>
                  <span className="underline underline-offset-2">{siteConfig.supportEmail}</span>
                </a>
              </p>
              <TelegramButton className="mt-5 max-lg:!h-7 max-lg:!w-7 max-lg:[&>svg]:!h-4 max-lg:[&>svg]:!w-4 lg:mt-3.5 lg:h-[25px] lg:w-[25px] lg:[&>svg]:h-[13px] lg:[&>svg]:w-[13px]" />
              <PreferredSourcesButton className="mt-5 w-full max-w-md max-lg:!h-10 max-lg:!border-[#d9dfe8] max-lg:!bg-white max-lg:!py-0 max-lg:!text-sm max-lg:!text-[#111111] dark:max-lg:!border-[#3a3a3a] dark:max-lg:!bg-[#111214] dark:max-lg:!text-white lg:mt-3 lg:h-[35px] lg:max-w-none lg:py-0 lg:text-[10.6px] lg:font-medium lg:[&>svg]:h-[14px] lg:[&>svg]:w-[14px]" />
              <p className="hidden">
                {siteConfig.tagline} Every deal is supervised from payment to handover, so buyers and sellers can trade
                with confidence.
              </p>
            </div>
          </div>

          {/* Link columns (tablet only — reference desktop footer has none) */}
          <div className="hidden grid-cols-3 gap-8 md:grid lg:hidden">
            {columns.map((col) => (
              <div key={col.title}>
                <h4 className="mb-3 text-sm font-bold uppercase tracking-wide text-app-text">{col.title}</h4>
                <ul className="space-y-2 text-sm">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="text-app-muted transition hover:text-app-accentText">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom zone: pinned to the footer bottom on desktop (mt-auto),
            leaving the reference's empty patterned middle area. */}
        <div className="lg:mt-auto">
          <p className="hidden">
            ChaneelSwap is an independent marketplace and is not affiliated with, endorsed by, or sponsored by YouTube
            or Google LLC. YouTube is a trademark of Google LLC. Channel sales are agreements between buyers and
            sellers; ChaneelSwap provides escrow and transfer supervision.
          </p>

          <p className="mt-8 text-sm font-medium text-app-text lg:mt-0 lg:max-w-[254px] lg:text-[12.36px] lg:font-normal lg:leading-[15.5px]">
            All images and trademarks belong to their respective owners.
          </p>

          <div className="lg:mt-[15px] lg:flex lg:items-center lg:justify-between lg:gap-6">
            <div className="mt-5 grid grid-cols-4 items-start gap-x-3 text-[15px] font-medium leading-[19px] lg:mt-0 lg:flex lg:items-center lg:gap-x-5 lg:text-[14.126px] lg:leading-[21px]">
              <Link href="/terms" className="text-app-text transition hover:text-app-accentText lg:underline lg:underline-offset-2">Terms and conditions</Link>
              <Link href="/privacy" className="text-app-text transition hover:text-app-accentText lg:underline lg:underline-offset-2">Privacy Policy</Link>
              <Link href="/refund" className="text-app-text transition hover:text-app-accentText lg:underline lg:underline-offset-2">Refund Policy</Link>
              <button onClick={openCookieSettings} className="text-left text-app-text transition hover:text-app-accentText lg:underline lg:underline-offset-2">
                Cookie Settings
              </button>
            </div>

            <p className="mt-5 text-[13px] text-app-muted lg:mt-0 lg:text-right lg:text-[14.126px] lg:leading-[21px]">
              Copyright © {new Date().getFullYear()} {siteConfig.name}. All Rights Reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
