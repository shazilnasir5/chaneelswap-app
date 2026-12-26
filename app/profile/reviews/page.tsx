"use client";

import { GuestSignInPrompt, ProfileLoading, ProfileSubShell, Stars, formatProfileDate } from "@/components/ProfileMenuRow";
import { useStore } from "@/lib/store";

export default function ProfileReviewsPage() {
  const { user, ready, reviewsFor } = useStore();

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to view your reviews." />;

  const reviews = reviewsFor("seller", user.id);

  return (
    <ProfileSubShell title="Reviews">
      <div className="panel flex flex-wrap items-center gap-3 !rounded-[20px]">
        <Stars rating={user.rating} className="h-6 w-6" />
        <span className="text-xl font-extrabold text-[#F79009]">{user.rating.toFixed(1)}</span>
        <span className="text-sm text-app-muted">
          {user.reviewCount === 0
            ? "No reviews yet"
            : `from ${user.reviewCount} review${user.reviewCount === 1 ? "" : "s"}`}
        </span>
      </div>

      {reviews.length === 0 ? (
        <div className="panel !rounded-[20px] text-center">
          <p className="text-[15px] font-semibold text-app-text">No reviews yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-app-muted">
            Reviews from buyers appear here after a completed deal. A strong review history unlocks profile badges
            and builds buyer trust.
          </p>
        </div>
      ) : (
        reviews.map((r) => (
          <article key={r.id} className="panel !rounded-[20px]">
            <div className="flex flex-wrap items-center gap-2">
              <Stars rating={r.rating} className="h-4 w-4" />
              <h2 className="text-[15px] font-bold text-app-text">{r.title}</h2>
              {r.sample && (
                <span className="badge bg-slate-100 text-slate-600 dark:bg-app-surface2 dark:text-app-muted">Sample</span>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-app-muted">{r.text}</p>
            {r.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.tags.map((tag) => (
                  <span key={tag} className="chip bg-app-secondaryBg text-app-accentText">
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-app-muted">
              {r.authorName} · {formatProfileDate(r.createdAt)}
            </p>
          </article>
        ))
      )}
    </ProfileSubShell>
  );
}
