"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GuestSignInPrompt, ProfileLoading, ProfileSubShell, UserAvatar, formatProfileDate } from "@/components/ProfileMenuRow";
import { useTheme, type ThemeChoice } from "@/components/ThemeProvider";
import { useToast } from "@/components/Toast";
import { countries } from "@/lib/config";
import { useStore } from "@/lib/store";
import ThemedSelect from "../../../components/ThemedSelect";

const themeOptions: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export default function ProfileOptionsPage() {
  const { user, ready, updateProfile, logout } = useStore();
  const { choice, setChoice } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name);
      setCountry(user.country);
      setDescription(user.description);
    }
  }, [user]);

  if (!ready) return <ProfileLoading />;
  if (!user) return <GuestSignInPrompt message="Sign in to edit your profile options." />;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast("Name cannot be empty", "error");
      return;
    }
    updateProfile({ name: name.trim(), country, description: description.trim() });
    toast("Profile saved", "success");
  }

  return (
    <ProfileSubShell title="Options">
      <form onSubmit={handleSave} className="panel !rounded-[20px]">
        <div className="flex items-center gap-3">
          <UserAvatar user={user} className="h-14 w-14 text-xl" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-app-text">{user.name}</p>
            <p className="truncate text-sm text-app-muted">@{user.username}</p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="label" htmlFor="opt-name">Display name</label>
            <input
              id="opt-name"
              className="input !rounded-xl !py-3"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className="label" htmlFor="opt-country">Country</label>
            <ThemedSelect
              id="opt-country"
              className="input !rounded-xl !py-3"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </ThemedSelect>
          </div>
          <div>
            <label className="label" htmlFor="opt-description">Description</label>
            <textarea
              id="opt-description"
              className="input !rounded-xl"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a description about yourself…"
            />
            <p className="mt-1.5 text-[13px] text-app-muted">Shown on your public profile page.</p>
          </div>
        </div>

        <button type="submit" className="btn-primary mt-5 w-full !rounded-xl !py-3 sm:w-auto sm:!px-8">
          Save changes
        </button>
      </form>

      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">Account</h2>
        <dl className="mt-3 divide-y divide-app-border">
          {[
            { label: "Email", value: user.email },
            { label: "Username", value: `@${user.username}` },
            { label: "Account type", value: user.role.charAt(0).toUpperCase() + user.role.slice(1) },
            { label: "Member since", value: formatProfileDate(user.memberSince) },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3 py-3">
              <dt className="text-sm text-app-muted">{row.label}</dt>
              <dd className="truncate text-sm font-semibold text-app-text">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="panel !rounded-[20px]">
        <h2 className="text-[17px] font-bold text-app-text">Appearance</h2>
        <p className="mt-1 text-sm text-app-muted">Choose how ChaneelSwap looks on this device.</p>
        <div
          className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-app-border bg-app-surface2 p-1"
          role="radiogroup"
          aria-label="Theme"
        >
          {themeOptions.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={choice === t.value}
              onClick={() => setChoice(t.value)}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                choice === t.value
                  ? "bg-[var(--selected-toggle-bg)] text-[var(--selected-text)]"
                  : "text-app-muted hover:text-app-text"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-[20px] border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-[#2A1212]">
        <h2 className="text-[17px] font-bold text-red-700 dark:text-[#FF8A80]">Danger zone</h2>
        <p className="mt-1 text-sm text-red-700/80 dark:text-[#FF8A80]/80">
          Sign out of ChaneelSwap on this device. Your listings, deals and balance stay on your account.
        </p>
        <button
          type="button"
          className="btn-danger mt-4 !rounded-xl !px-6 !py-2.5"
          onClick={() => {
            logout();
            router.push("/");
          }}
        >
          Sign out
        </button>
      </section>
    </ProfileSubShell>
  );
}
