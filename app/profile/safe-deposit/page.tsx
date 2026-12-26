"use client";

import Link from "next/link";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell } from "@/components/ProfileMenuRow";
import { siteConfig } from "@/lib/config";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";

const kycLabels: Record<User["kycStatus"], { label: string; cls: string }> = {
  approved: { label: "Identity verified", cls: "bg-emerald-100 text-emerald-800 dark:bg-[#16311A] dark:text-[#5FD655]" },
  pending: { label: "Verification under review", cls: "bg-amber-100 text-amber-800 dark:bg-[#3A2E12] dark:text-[#FFC24D]" },
  rejected: { label: "Verification rejected", cls: "bg-red-100 text-red-800 dark:bg-[#3A1A1A] dark:text-[#FF8A80]" },
  not_submitted: { label: "Identity not verified", cls: "bg-slate-100 text-slate-600 dark:bg-app-surface2 dark:text-app-muted" },
};

const protections = [
  {
    title: "Funds held in escrow",
    text: "The buyer's payment is held by ChaneelSwap — it is not released to the seller until the transfer is confirmed.",
  },
  {
    title: "Agent-supervised transfer",
    text: "A ChaneelSwap agent supervises the ownership handover, so access changes hands in the right order.",
  },
  {
    title: `${siteConfig.transferWaitDays}-day inspection period`,
    text: "The buyer gets a full inspection window to check the channel before the seller is paid out.",
  },
  {
    title: "Dispute handling",
    text: "If something does not match the listing, the deal can be disputed before escrow releases the money.",
  },
];

export default function SafeDepositPage() {
  const { user, ready } = useStore();

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to view your safe deposit." />;

  const kyc = kycLabels[user.kycStatus];

  return (
    <ProfileSubShell title="Safe deposit">
      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">What is a safe deposit?</h2>
        <p className="mt-2 text-sm leading-relaxed text-app-muted">
          Every ChaneelSwap deal runs through escrow. When a buyer pays, the money goes into a safe deposit held by
          ChaneelSwap instead of going straight to the seller. The deposit is only released once the channel transfer
          is confirmed — so buyers never pay for access they do not receive, and sellers always get paid for a
          completed handover.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-app-muted">
          Withdrawals from your balance require approved identity verification (KYC), which keeps payouts tied to a
          verified account holder.
        </p>
      </section>

      <section className="panel !rounded-[20px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-bold text-app-text">Identity verification</h2>
            <p className="mt-1 text-sm text-app-muted">Required before you can withdraw from your safe deposit.</p>
          </div>
          <span className={`badge ${kyc.cls}`}>{kyc.label}</span>
        </div>
        {user.kycStatus !== "approved" && (
          <Link href="/kyc" className="btn-primary mt-4 !px-5 !py-2.5">
            {user.kycStatus === "pending" ? "View verification" : "Complete verification"}
          </Link>
        )}
      </section>

      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">How your deposit is protected</h2>
        <ul className="mt-3 space-y-4">
          {protections.map((p) => (
            <li key={p.title} className="flex gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-app-secondaryBg text-app-accentText">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span>
                <span className="block text-sm font-bold text-app-text">{p.title}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-app-muted">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-app-muted">
          Read more about how escrow works on the{" "}
          <Link href="/escrow" className="font-semibold text-app-accentText hover:underline">
            Escrow Service
          </Link>{" "}
          page.
        </p>
      </section>
    </ProfileSubShell>
  );
}
