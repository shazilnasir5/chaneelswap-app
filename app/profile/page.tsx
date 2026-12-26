"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import ChannelArt from "@/components/ChannelArt";
import {
  GuestSignInPrompt,
  PencilIcon,
  ProfileLoading,
  Stars,
} from "@/components/ProfileMenuRow";
import { useToast } from "@/components/Toast";
import { formatUsd, profileBadgesFor } from "@/lib/config";
import { useStore } from "@/lib/store";
import type { ListingStatus, ServiceStatus } from "@/lib/types";
import { serviceHref } from "@/app/services/data";
import { VerifiedSeal } from "@/components/VerifiedSeal";
import { uploadAvatar } from "@/lib/storage";

function statusChip(status: ListingStatus | ServiceStatus) {
  const styles: Record<string, string> = {
    live: "bg-emerald-100 text-emerald-800 dark:bg-[#16311A] dark:text-[#5FD655]",
    pending: "bg-amber-100 text-amber-800 dark:bg-[#3A2E12] dark:text-[#FFC24D]",
    paused: "bg-slate-100 text-slate-600 dark:bg-app-surface2 dark:text-app-muted",
    sold: "bg-blue-100 text-blue-800 dark:bg-app-secondaryBg dark:text-app-accentText",
    rejected: "bg-red-100 text-red-800 dark:bg-[#3A1A1A] dark:text-[#FF8A80]",
  };
  return (
    <span className={`badge shrink-0 capitalize ${styles[status] ?? styles.paused}`}>{status}</span>
  );
}

export default function ProfilePage() {
  const { user, ready, logout, db, updateProfile } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [listingTab, setListingTab] = useState<"channels" | "services">("channels");
  const [listingSearch, setListingSearch] = useState("");

  const reviewTags = useMemo(() => {
    if (!user) return {};
    const counts: Record<string, number> = {};
    for (const r of db.reviews) {
      if (r.targetType === "seller" && r.targetId === user.id && r.status === "published") {
        for (const tag of r.tags) counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }
    return counts;
  }, [db.reviews, user]);

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt />;

  const unread = db.notifications.filter((n) => n.userId === user.id && !n.read).length;
  const myListings = db.listings.filter((l) => l.sellerId === user.id);
  const myServices = db.services.filter((s) => s.sellerId === user.id);
  const liveListings = myListings.filter((l) => l.status === "live").length;
  const badges = profileBadgesFor(user, { reviewTags, liveListings });
  const profileUrl = `chaneelswap.vercel.app/user/${user.username}`;

  const q = listingSearch.trim().toLowerCase();
  const visibleListings = q
    ? myListings.filter((l) => l.channelName.toLowerCase().includes(q))
    : myListings;
  const visibleServices = q
    ? myServices.filter((s) => s.title.toLowerCase().includes(q))
    : myServices;

  async function copyProfileLink() {
    try {
      await navigator.clipboard.writeText(`https://${profileUrl}`);
      toast("Link copied", "success");
    } catch {
      toast("Could not copy the link", "error");
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 md:py-10 lg:grid lg:max-w-[1440px] lg:grid-cols-[180px_minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-8 lg:px-10 lg:py-12">
      {/* Header: avatar, username, rating, public link */}
      <div className="flex items-start gap-4 lg:col-start-2 lg:row-start-1 lg:min-h-[210px] lg:items-center lg:gap-7 lg:rounded-[20px] lg:border lg:border-app-border lg:px-8 lg:py-7">
        <Link href="/profile/options" className="relative shrink-0" aria-label="Edit profile">
          <span className="relative flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-app-secondaryBg text-app-accentText lg:h-[150px] lg:w-[150px]">
            {user.avatarUrl ? <img src={user.avatarUrl} alt={`${user.name} profile`} className="h-full w-full object-contain" /> : <>
            <svg className="h-10 w-10 lg:h-[74px] lg:w-[74px]" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="3.6" />
              <path strokeLinecap="round" d="M5 20c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" />
            </svg>
            </>}
          </span>
          <span className="absolute inset-0 flex items-center justify-center text-app-text">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-app-border bg-app-surface lg:h-9 lg:w-9 lg:rounded-lg">
              <PencilIcon className="h-3 w-3 lg:h-[18px] lg:w-[18px]" />
            </span>
          </span>
        </Link>
        <label htmlFor="profile-avatar-upload" className="-ml-2 mt-9 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-app-border bg-app-surface text-app-accentText" title="Upload profile picture" aria-label="Upload profile picture">
          <PencilIcon className="h-4 w-4" />
        </label>
        <input id="profile-avatar-upload" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={async (e) => {
          const file = e.target.files?.[0]; if (!file) return;
          const result = await uploadAvatar(user.id, file);
          if (result?.ok && result.publicUrl) { updateProfile({ avatarUrl: result.publicUrl }); toast("Profile picture updated", "success"); }
          else toast(result?.error || "Profile picture upload is unavailable in demo mode", "error");
          e.target.value = "";
        }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {editingName ? (
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="input !min-w-0 !rounded-lg !px-3 !py-2 text-xl font-extrabold lg:text-[26px]"
                  aria-label="Display name"
                  autoFocus
                />
                <button
                  type="button"
                  aria-label="Save name"
                  disabled={!nameDraft.trim()}
                  onClick={() => {
                    updateProfile({ name: nameDraft.trim() });
                    setEditingName(false);
                    toast("Name updated", "success");
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2952FF] text-white disabled:opacity-50"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4 4L19 6" /></svg>
                </button>
                <button
                  type="button"
                  aria-label="Cancel name edit"
                  onClick={() => setEditingName(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-app-border text-app-muted"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24"><path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            ) : (
              <>
                <h1 className="truncate text-xl font-extrabold tracking-tight text-app-text lg:text-[26px]">{user.name}</h1>
                <button
                  type="button"
                  aria-label="Edit display name"
                  onClick={() => { setNameDraft(user.name); setEditingName(true); }}
                  className="shrink-0 text-app-accentText transition hover:brightness-125"
                >
                  <PencilIcon className="h-[18px] w-[18px]" />
                </button>
              </>
            )}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <Stars rating={user.rating} />
            <span className="text-[15px] font-bold text-[#F79009]">{user.rating.toFixed(1)}</span>
            <span className="text-sm text-app-muted">({user.reviewCount})</span>
          </div>
          <div className="mt-2 flex max-w-full items-center gap-2 rounded-full border border-app-border bg-app-surface px-3 py-1.5 sm:max-w-sm lg:max-w-[370px]">
            <svg className="h-3.5 w-3.5 shrink-0 text-app-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 14a5 5 0 007.1 0l2.8-2.8a5 5 0 00-7.1-7.1L11.5 5.4M14 10a5 5 0 00-7.1 0L4.1 12.8a5 5 0 007.1 7.1l1.3-1.3" />
            </svg>
            <span className="min-w-0 flex-1 truncate text-[13px] text-app-muted">
              chaneelswap.vercel.app/user/<span className="font-semibold text-app-text">{user.username}</span>
            </span>
            <button
              type="button"
              onClick={copyProfileLink}
              aria-label="Copy profile link"
              className="shrink-0 text-app-accentText transition hover:brightness-125"
            >
              <span className="flex items-center gap-1.5">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path strokeLinecap="round" d="M5 15V6a2 2 0 012-2h9" />
                </svg>
                <span className="hidden text-[13px] font-semibold lg:inline">Copy</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Menu: cards on mobile, plain left rail on desktop (reference order) */}
      <nav className="mt-6 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:mt-1" aria-label="Profile">
        <div className="card flex flex-col divide-y divide-app-border overflow-hidden !rounded-[20px] lg:divide-y-0 lg:!rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
          {[
            { order: "order-1 lg:order-none", href: "/profile", label: "Profile", active: true },
            { order: "order-7 lg:order-none", href: "/notifications", label: "Notifications", badge: unread },
            { order: "order-8 lg:order-none", href: "/profile/options", label: "Options", redDot: true },
            { order: "order-9 lg:order-none", href: "/profile/favourites", label: "Favourite" },
            { order: "order-2 lg:order-none", href: "/deals", label: "My Deals" },
            { order: "order-3 lg:order-none", href: "/profile/instant-sell", label: "Instant sell" },
            { order: "order-6 lg:order-none", href: "/profile/reviews", label: "Reviews" },
            { order: "order-4 lg:order-none", href: "/profile/balance", label: "Balance" },
            { order: "order-5 lg:order-none", href: "/profile/safe-deposit", label: "Safe deposit" },
            { order: "order-10 lg:order-none", href: "/profile/saved-searches", label: "Saved Searches" },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`${item.order} flex items-center gap-3 px-4 py-[15px] text-[15px] font-semibold transition hover:bg-app-surface2 lg:px-0 lg:py-[13px] lg:text-[16px] lg:hover:bg-transparent ${
                item.active ? "text-app-accentText" : "text-app-text"
              }`}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate">{item.label}</span>
                {item.redDot && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />}
              </span>
              {!!item.badge && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2952FF] px-1.5 text-[11px] font-bold text-white">
                  {item.badge}
                </span>
              )}
              <svg className="h-4 w-4 shrink-0 text-app-muted lg:hidden" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/");
          }}
          className="mt-4 flex items-center gap-2 px-1 text-[15px] font-bold text-red-500 transition hover:text-red-400 lg:mt-6 lg:px-0 lg:text-[16px]"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 21H6a2 2 0 01-2-2V5a2 2 0 012-2h3M16 17l5-5-5-5M21 12H9" />
          </svg>
          Logout
        </button>
      </nav>

      {/* Ambassador banner */}
      <div
        className="mt-5 rounded-[20px] px-5 py-5 lg:col-start-3 lg:row-start-1 lg:mt-0 lg:min-h-[210px] lg:px-7 lg:py-6"
        style={{ backgroundImage: "linear-gradient(120deg, #2952FF 0%, #135DFB 100%)" }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/15 px-3 py-1 text-[13px] font-semibold text-[#BFE3FF]">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1" />
          </svg>
          $40+ per client
        </span>
        <p className="mt-4 text-[20px] font-extrabold leading-snug text-white lg:text-[24px]">
          Turn your audience into <span className="text-[#7DD3FC]">passive income</span>
        </p>
        <p className="mt-2 text-sm text-white/85">Refer buyers, earn on every deal — no caps</p>
        <Link
          href="/ambassador-program"
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/15 px-4 py-3 text-[15px] font-bold text-white transition hover:bg-white/25"
        >
          Apply to Ambassador Program
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>

      {/* Description */}
      <section className="mt-7 lg:col-start-2 lg:row-start-2 lg:mt-8">
        <div className="flex items-center gap-2">
          <h2 className="text-[17px] font-bold text-app-text">Description</h2>
          {!editingDesc && (
            <button
              type="button"
              aria-label="Edit description"
              onClick={() => {
                setDescDraft(user.description);
                setEditingDesc(true);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-app-secondaryBg text-app-accentText transition hover:brightness-110"
            >
              <PencilIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {editingDesc ? (
          <div className="mt-3">
            <textarea
              className="input !rounded-xl"
              rows={4}
              value={descDraft}
              onChange={(e) => setDescDraft(e.target.value)}
              placeholder="Add a description about yourself…"
              autoFocus
            />
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                className="btn-primary !px-5 !py-2.5"
                onClick={() => {
                  updateProfile({ description: descDraft.trim() });
                  setEditingDesc(false);
                  toast("Description saved", "success");
                }}
              >
                Save
              </button>
              <button type="button" className="btn-outline !px-5 !py-2.5" onClick={() => setEditingDesc(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-app-muted">
            {user.description || "Add a description about yourself…"}
          </p>
        )}
      </section>

      {/* Badges */}
      <section className="mt-7 lg:col-start-3 lg:row-start-2 lg:mt-8">
        <h2 className="text-[17px] font-bold text-app-text">My Badges</h2>
        <div className="mt-3 flex flex-wrap gap-2 lg:rounded-[20px] lg:border lg:border-app-border lg:p-5">
          {badges.map((b) =>
            b.unlocked ? (
              <span
                key={b.id}
                title={b.hint}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-app-secondaryBg px-3 py-2 text-sm font-semibold text-app-accentText"
              >
                {b.id === "verified_seller" && <VerifiedSeal className="h-4 w-4" />}
                {b.label}
              </span>
            ) : (
              <span
                key={b.id}
                title={b.hint}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-app-border px-3 py-2 text-sm font-semibold text-app-muted"
              >
                {b.label}
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path strokeLinecap="round" d="M8 11V8a4 4 0 018 0v3" />
                </svg>
              </span>
            )
          )}
        </div>
      </section>

      {/* My Listing */}
      <section className="mt-9 lg:col-span-2 lg:col-start-2 lg:row-start-3 lg:mt-12">
        <h2 className="text-[26px] font-extrabold tracking-tight text-app-text">My Listing</h2>
        <div className="mt-4 flex flex-wrap gap-2.5 lg:flex-nowrap lg:items-center">
          <button
            type="button"
            onClick={() => setListingTab("channels")}
            aria-pressed={listingTab === "channels"}
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[15px] font-semibold transition lg:h-[46px] lg:w-[215px] lg:justify-center ${
              listingTab === "channels"
                ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-app-text dark:bg-transparent"
                : "border-app-border text-app-muted hover:text-app-text"
            }`}
          >
            Channels
            <span
              className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-bold ${
                listingTab === "channels" ? "bg-[#2952FF] text-white" : "bg-app-secondaryBg text-app-accentText"
              }`}
            >
              {myListings.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setListingTab("services")}
            aria-pressed={listingTab === "services"}
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[15px] font-semibold transition lg:h-[46px] lg:w-[215px] lg:justify-center ${
              listingTab === "services"
                ? "border-[var(--selected-border)] bg-[var(--selected-bg)] text-app-text dark:bg-transparent"
                : "border-app-border text-app-muted hover:text-app-text"
            }`}
          >
            Services
            <span
              className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] font-bold ${
                listingTab === "services" ? "bg-[#2952FF] text-white" : "bg-app-secondaryBg text-app-accentText"
              }`}
            >
              {myServices.length}
            </span>
          </button>
        <input
          type="search"
          className="input mt-3.5 !rounded-xl !py-3 lg:mt-0 lg:h-[46px] lg:min-w-0 lg:flex-1"
          placeholder="Search listing"
          value={listingSearch}
          onChange={(e) => setListingSearch(e.target.value)}
          aria-label="Search listing"
        />
        </div>

        {listingTab === "channels" ? (
          visibleListings.length === 0 ? (
            <div className="mt-5">
              <p className="text-[15px] text-app-muted">No listings found.</p>
              <Link href="/sell" className="btn-primary mt-4 !px-5 !py-2.5 lg:hidden">
                Sell a channel
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {visibleListings.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/channel/${l.id}`}
                    className="card flex items-center gap-3 !rounded-2xl p-3 transition hover:border-[#2952FF]"
                  >
                      <ChannelArt
                        seed={l.artworkSeed ?? l.id}
                        title={l.channelName}
                        imageUrl={l.artworkUrl}
                        className="h-12 w-16 shrink-0 rounded-lg object-contain"
                      />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-app-text">{l.channelName}</span>
                      <span className="mt-0.5 block text-[13px] text-app-muted">{l.niche}</span>
                    </span>
                    {statusChip(l.status)}
                    <span className="shrink-0 text-[15px] font-extrabold text-app-text">{formatUsd(l.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : visibleServices.length === 0 ? (
          <div className="mt-5">
            <p className="text-[15px] text-app-muted">No services found.</p>
            <Link href="/sell" className="btn-primary mt-4 !px-5 !py-2.5 lg:hidden">
              Offer a service
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {visibleServices.map((s) => (
              <li key={s.id}>
                <Link
                  href={serviceHref(s)}
                  className="card flex items-center gap-3 !rounded-2xl p-3 transition hover:border-[#2952FF]"
                >
                  <ChannelArt seed={s.artworkSeed} title={s.title} className="h-12 w-16 shrink-0 rounded-lg object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-app-text">{s.title}</span>
                    <span className="mt-0.5 block text-[13px] text-app-muted">{s.category}</span>
                  </span>
                  {statusChip(s.status)}
                  <span className="shrink-0 text-[15px] font-extrabold text-app-text">{formatUsd(s.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
