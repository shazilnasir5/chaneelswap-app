"use client";

import Link from "next/link";
import ChannelCard from "@/components/ChannelCard";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell } from "@/components/ProfileMenuRow";
import { useToast } from "@/components/Toast";
import { formatUsd } from "@/lib/config";
import { useStore } from "@/lib/store";
import { serviceHref } from "@/app/services/data";

export default function FavouritesPage() {
  const { user, ready, myFavourites, listingById, serviceById, toggleFavourite } = useStore();
  const toast = useToast();

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to view your favourites." />;

  const favourites = myFavourites();
  const listings = favourites
    .filter((f) => f.targetType === "listing")
    .map((f) => listingById(f.targetId))
    .filter((l) => l !== undefined);
  const services = favourites
    .filter((f) => f.targetType === "service")
    .map((f) => serviceById(f.targetId))
    .filter((s) => s !== undefined);

  function removeService(id: string) {
    toggleFavourite("service", id);
    toast("Removed from favourites", "success");
  }

  return (
    <ProfileSubShell title="Favourite">
      {listings.length === 0 && services.length === 0 ? (
        <div className="panel !rounded-[20px] text-center">
          <p className="text-[15px] font-semibold text-app-text">No favourites yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-app-muted">
            Tap the heart on any channel or service and it will be saved here for quick access.
          </p>
          <Link href="/listings" className="btn-primary mt-5 !px-6 !py-2.5">
            Browse channels
          </Link>
        </div>
      ) : (
        <>
          {listings.length > 0 && (
            <section>
              <h2 className="text-[17px] font-bold text-app-text">Channels</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-3">
                {listings.map((l) => (
                  <ChannelCard key={l.id} listing={l} />
                ))}
              </div>
            </section>
          )}

          {services.length > 0 && (
            <section>
              <h2 className="text-[17px] font-bold text-app-text">Services</h2>
              <ul className="mt-3 space-y-2.5">
                {services.map((s) => (
                  <li key={s.id} className="card flex items-center gap-3 !rounded-2xl p-3">
                    <span
                      className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg text-lg font-extrabold text-white"
                      style={{ backgroundImage: `linear-gradient(135deg, ${s.artworkFrom}, ${s.artworkTo})` }}
                      aria-hidden="true"
                    >
                      {s.title.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold text-app-text">{s.title}</span>
                      <span className="mt-0.5 block text-[13px] text-app-muted">
                        {s.category} · {formatUsd(s.price)}
                      </span>
                    </span>
                    <Link href={serviceHref(s)} className="btn-secondary shrink-0 !px-3.5 !py-2 !text-[13px]">
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeService(s.id)}
                      aria-label={`Remove ${s.title} from favourites`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 transition hover:bg-red-50 dark:hover:bg-[#3A1A1A]"
                    >
                      <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M4.3 6.3a4.5 4.5 0 016.4 0l1.3 1.3 1.3-1.3a4.5 4.5 0 116.4 6.4L12 20.4l-7.7-7.7a4.5 4.5 0 010-6.4z" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </ProfileSubShell>
  );
}
