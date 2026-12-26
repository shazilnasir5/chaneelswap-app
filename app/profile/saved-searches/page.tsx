"use client";

import Link from "next/link";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell, formatProfileDate } from "@/components/ProfileMenuRow";
import { useToast } from "@/components/Toast";
import { formatSubs, formatUsd } from "@/lib/config";
import { useStore } from "@/lib/store";
import type { SavedSearchFilters } from "@/lib/types";

function describeFilters(f: SavedSearchFilters): string[] {
  const parts: string[] = [];
  if (f.search) parts.push(`“${f.search}”`);
  if (f.niche && f.niche !== "all") parts.push(f.niche);
  if (f.language && f.language !== "all") parts.push(f.language);
  if (f.country && f.country !== "all") parts.push(f.country);
  if (f.monetization === "monetized") parts.push("Monetized");
  if (f.monetization === "not") parts.push("Not monetized");
  if (f.minPrice !== undefined) parts.push(`From ${formatUsd(f.minPrice)}`);
  if (f.maxPrice !== undefined) parts.push(`Up to ${formatUsd(f.maxPrice)}`);
  if (f.minSubs !== undefined) parts.push(`${formatSubs(f.minSubs)}+ subs`);
  if (f.maxSubs !== undefined) parts.push(`Up to ${formatSubs(f.maxSubs)} subs`);
  if (f.minRevenue !== undefined) parts.push(`${formatUsd(f.minRevenue)}+/mo`);
  if (f.contentType && f.contentType !== "all") parts.push(f.contentType);
  if (f.instantOnly) parts.push("Instant Buy");
  if (f.verifiedOnly) parts.push("Verified");
  if (f.sort) parts.push(`Sort: ${f.sort}`);
  return parts;
}

export default function SavedSearchesPage() {
  const { user, ready, mySavedSearches, deleteSavedSearch } = useStore();
  const toast = useToast();

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to view your saved searches." />;

  const searches = mySavedSearches();

  return (
    <ProfileSubShell title="Saved Searches">
      {searches.length === 0 ? (
        <div className="panel !rounded-[20px] text-center">
          <p className="text-[15px] font-semibold text-app-text">No saved searches yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-app-muted">
            Set your filters on the marketplace, then tap the bookmark “Save search” button above the listings to
            keep that search here.
          </p>
          <Link href="/listings" className="btn-primary mt-5 !px-6 !py-2.5">
            Browse channels
          </Link>
        </div>
      ) : (
        searches.map((s) => {
          const parts = describeFilters(s.filters);
          return (
            <article key={s.id} className="panel !rounded-[20px]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-bold text-app-text">{s.name}</h2>
                  <p className="mt-0.5 text-xs text-app-muted">Saved {formatProfileDate(s.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link href={`/listings?savedSearch=${s.id}`} className="btn-primary !px-4 !py-2 !text-[13px]">
                    Apply
                  </Link>
                  <button
                    type="button"
                    className="btn-outline !px-4 !py-2 !text-[13px]"
                    onClick={() => {
                      deleteSavedSearch(s.id);
                      toast("Saved search deleted", "success");
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
              {parts.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {parts.map((part) => (
                    <span key={part} className="chip bg-app-surface2 text-app-muted">
                      {part}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-app-muted">All channels, no filters.</p>
              )}
            </article>
          );
        })
      )}
    </ProfileSubShell>
  );
}
