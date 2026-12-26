"use client";

import Link from "next/link";
import ChannelArt from "@/components/ChannelArt";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell } from "@/components/ProfileMenuRow";
import { useToast } from "@/components/Toast";
import { formatUsd } from "@/lib/config";
import { useStore } from "@/lib/store";

export default function InstantSellPage() {
  const { user, ready, db, setListingInstant } = useStore();
  const toast = useToast();

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to set up Instant sell." />;

  const liveListings = db.listings.filter((l) => l.sellerId === user.id && l.status === "live");

  const requirements = [
    {
      label: "Identity verified (KYC approved)",
      done: user.kycStatus === "approved",
      hint: user.kycStatus === "approved" ? "Done" : "Complete verification on the KYC page",
    },
    {
      label: "Channel passes a due-diligence check",
      done: liveListings.some((l) => l.verified),
      hint: liveListings.some((l) => l.verified)
        ? "At least one live listing is Verified"
        : "Verified listings qualify for Instant Buy",
    },
    {
      label: "Brand Account ready for transfer",
      done: false,
      hint: "The channel must be on a Brand Account so ownership can move instantly",
    },
  ];

  return (
    <ProfileSubShell title="Instant sell">
      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">Sell in minutes, not days</h2>
        <p className="mt-2 text-sm leading-relaxed text-app-muted">
          Instant Buy listings are pre-verified before they go live, so a buyer can complete the purchase and receive
          channel access within minutes instead of waiting through the standard transfer steps. Because the checks
          happen up front, Instant Buy channels stand out in the marketplace and tend to sell faster.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-app-muted">
          On Instant Buy deals the <strong className="text-app-text">buyer pays the escrow fee</strong>, so the full
          listing price is what lands in your balance.
        </p>
      </section>

      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">Requirements</h2>
        <ul className="mt-3 space-y-3.5">
          {requirements.map((r) => (
            <li key={r.label} className="flex gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  r.done ? "bg-[#2952FF] text-white" : "border border-app-border text-app-muted"
                }`}
              >
                {r.done ? (
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                )}
              </span>
              <span>
                <span className="block text-sm font-bold text-app-text">{r.label}</span>
                <span className="block text-[13px] text-app-muted">{r.hint}</span>
              </span>
            </li>
          ))}
        </ul>
        {user.kycStatus !== "approved" && (
          <Link href="/kyc" className="btn-secondary mt-4 !px-5 !py-2.5">
            Complete verification
          </Link>
        )}
      </section>

      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">Your live listings</h2>
        {liveListings.length === 0 ? (
          <>
            <p className="mt-2 text-sm text-app-muted">
              You have no live listings yet. List a channel and switch on Instant Buy once it is verified.
            </p>
            <Link href="/sell" className="btn-primary mt-4 !px-5 !py-2.5">
              List a channel for Instant Buy
            </Link>
          </>
        ) : (
          <>
            <ul className="mt-3 space-y-2.5">
              {liveListings.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-2xl border border-app-border p-3">
                  <ChannelArt
                    seed={l.artworkSeed ?? l.id}
                    title={l.channelName}
                    imageUrl={l.artworkUrl}
                    className="h-11 w-14 shrink-0 rounded-lg object-contain"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-app-text">{l.channelName}</span>
                    <span className="block text-[13px] text-app-muted">
                      {formatUsd(l.price)}
                      {l.verified ? " · Verified" : " · not Verified yet"}
                    </span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={l.instant}
                    aria-label={`Instant Buy for ${l.channelName}`}
                    onClick={() => {
                      setListingInstant(l.id, !l.instant);
                      toast(
                        !l.instant ? `${l.channelName} is now Instant Buy` : `${l.channelName} is no longer Instant Buy`,
                        "success"
                      );
                    }}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${l.instant ? "bg-[#2952FF]" : "bg-app-surface2"}`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${l.instant ? "left-6" : "left-1"}`}
                    />
                  </button>
                  <span className="hidden w-14 shrink-0 text-[13px] font-semibold text-app-muted sm:block">
                    {l.instant ? "Instant" : "Standard"}
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/sell" className="btn-primary mt-4 !px-5 !py-2.5">
              List a channel for Instant Buy
            </Link>
          </>
        )}
      </section>
    </ProfileSubShell>
  );
}
