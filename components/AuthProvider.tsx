"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import {
  ensureProfile,
  getSession,
  isSupabaseConfigured,
  onAuthStateChange,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  userFromSession,
} from "@/lib/auth";
import { useToast } from "./Toast";

type AuthMode = "signin" | "signup" | "forgot";

interface AuthApi {
  openAuth: (mode?: AuthMode) => void;
  closeAuth: () => void;
}

const AuthContext = createContext<AuthApi>({ openAuth: () => {}, closeAuth: () => {} });

export function useAuth() {
  return useContext(AuthContext);
}


export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AuthMode | null>(null);
  const openAuth = useCallback((m: AuthMode = "signin") => setMode(m), []);
  const closeAuth = useCallback(() => setMode(null), []);
  const { syncExternalUser } = useStore();
  const syncRef = useRef(syncExternalUser);
  syncRef.current = syncExternalUser;

  // Production only: mirror the Supabase session into the store
  // so existing pages keep reading useStore().user. In demo
  // mode this effect does nothing.
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    const apply = async (session: Awaited<ReturnType<typeof getSession>>) => {
      const user = session ? await ensureProfile(session.user).catch(() => userFromSession(session.user)) : null;
      if (!cancelled) syncRef.current(user);
      if (!cancelled && session && typeof window !== "undefined") {
        const intended = sessionStorage.getItem("chaneelswap:oauth_return");
        if (intended && intended !== window.location.pathname + window.location.search + window.location.hash) {
          sessionStorage.removeItem("chaneelswap:oauth_return");
          window.location.assign(intended);
        } else if (intended) {
          sessionStorage.removeItem("chaneelswap:oauth_return");
        }
      }
    };
    getSession().then(apply);
    const unsubscribe = onAuthStateChange(apply);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ openAuth, closeAuth }}>
      {children}
      {mode && <AuthModal mode={mode} setMode={setMode} close={closeAuth} />}
    </AuthContext.Provider>
  );
}

function GoogleG({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

const inputCls =
  "input !rounded-xl !px-4 !py-3 !text-[15px] max-lg:!h-10 max-lg:!rounded-[10px] max-lg:!py-0 max-lg:!text-sm";
const helperCls = "mt-1.5 text-[13px] text-app-muted";

function AuthModal({
  mode,
  setMode,
  close,
}: {
  mode: AuthMode;
  setMode: (m: AuthMode) => void;
  close: () => void;
}) {
  const { login, signup, db } = useStore();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [promo, setPromo] = useState("");
  const role = "buyer" as const; // one account buys and sells; no Buy/Sell toggle
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const configured = isSupabaseConfigured();

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create Account" : "Reset your password";
  const subtitle =
    mode === "signin"
      ? "Use your email and password or continue with Google."
      : mode === "signup"
        ? "Enter your details or continue with Google."
        : "Enter your email and we will send you a reset link.";

  function switchMode(m: AuthMode) {
    setError(null);
    setSent(false);
    setMode(m);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (configured) {
      // Real Supabase Auth. Same form/UI; demo branches below
      // only run when no Supabase env vars are set.
      setBusy(true);
      try {
        if (mode === "forgot") {
          const { error: err } = await sendPasswordReset(email);
          if (err) setError(err);
          else setSent(true);
          return;
        }
        if (password.length < 6) return setError("Password must be at least 6 characters.");
        if (mode === "signin") {
          if (!email.trim().includes("@"))
            return setError("Enter the email you signed up with.");
          const { error: err } = await signInWithEmail(email, password);
          if (err) setError(err);
          else {
            toast("Signed in successfully", "success");
            close();
          }
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email.");
        if (password !== confirm) return setError("Passwords do not match.");
        const prefix = email.split("@")[0].replace(/[._-]+/g, " ").trim();
        const displayName = prefix
          ? prefix.replace(/\b\w/g, (c) => c.toUpperCase())
          : "ChaneelSwap Member";
        const { error: err, needsEmailConfirmation } = await signUpWithEmail({
          name: displayName,
          email,
          password,
          role,
          country: "Pakistan",
        });
        if (err) setError(err);
        else if (needsEmailConfirmation) {
          toast("Account created — check your email to confirm, then sign in", "success");
          switchMode("signin");
        } else {
          toast(promo.trim() ? "Account created — promo code noted" : "Account created successfully", "success");
          close();
        }
      } finally {
        setBusy(false);
      }
      return;
    }
    if (mode === "forgot") {
      setSent(true);
      return;
    }
    if (mode === "signin") {
      // Accept an email or a username (≥ 3 chars), like the helper text says.
      const raw = email.trim();
      let loginEmail = raw;
      if (!raw.includes("@")) {
        if (raw.length < 3) return setError("Enter a valid email or a username (≥ 3 chars).");
        const byUsername = db.users.find((u) => u.username.toLowerCase() === raw.toLowerCase());
        if (byUsername) loginEmail = byUsername.email;
      }
      if (password.length < 6) return setError("Password must be at least 6 characters.");
      const err = login(loginEmail, password);
      if (err) setError(err);
      else {
        toast("Signed in successfully", "success");
        close();
      }
      return;
    }
    // signup — the name is derived from the email prefix (no name field, per design)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    const prefix = email.split("@")[0].replace(/[._-]+/g, " ").trim();
    const displayName = prefix
      ? prefix.replace(/\b\w/g, (c) => c.toUpperCase())
      : "ChaneelSwap Member";
    const err = signup(displayName, email.trim(), password, role, "Pakistan");
    if (err) setError(err);
    else {
      toast(promo.trim() ? "Account created — promo code noted" : "Account created successfully", "success");
      close();
    }
  }


  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <button aria-label="Close" onClick={close} className="fade-enter absolute inset-0 bg-black/60 backdrop-blur-md" />
      <div
        className="pop-enter relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-[24px] border border-[#2952FF]/40 bg-app-surface px-6 py-8 shadow-2xl max-lg:max-h-[calc(100dvh-24px)] max-lg:rounded-2xl max-lg:px-[25px] max-lg:py-7 sm:px-8 max-lg:sm:px-[25px]"
        style={{ boxShadow: "0 0 0 1px rgba(41,82,255,0.25), 0 0 48px rgba(41,82,255,0.28), 0 24px 60px rgba(0,0,0,0.45)" }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          onClick={close}
          aria-label="Close dialog"
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#2952FF] text-white transition hover:brightness-110"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        <>
            <h2 className={`text-center text-[26px] font-bold tracking-tight text-app-text max-lg:text-2xl max-lg:font-semibold ${mode === "signin" ? "max-lg:mt-7" : ""}`}>{title}</h2>
            <p className="mt-1.5 text-center text-sm text-app-muted">{subtitle}</p>

            {mode === "forgot" && sent ? (
              <div className="mt-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-[#16311A] dark:text-[#5FD655]">
                If an account exists for <strong>{email}</strong>, a password reset link is on its way.

                <button onClick={() => switchMode("signin")} className="link mt-2 block font-semibold">
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={`mt-6 space-y-4 max-lg:space-y-3 ${mode === "signin" ? "max-lg:mt-9" : "max-lg:mt-5"}`}>
                <div>
                  <label className="label" htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    type={mode === "signin" ? "text" : "email"}
                    inputMode="email"
                    autoComplete="email"
                    required
                    className={inputCls}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. jane@doe.com"
                  />
                  <p className={helperCls}>
                    {mode === "signin" ? "Enter a valid email or a username (≥ 3 chars)." : "Enter a valid email."}
                  </p>
                </div>

                {mode !== "forgot" && (
                  <div>
                    <label className="label" htmlFor="auth-password">Password</label>
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      required
                      className={inputCls}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-3">
                      <span className="text-[13px] text-app-muted">Minimum 6 characters.</span>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => switchMode("forgot")}
                          className="shrink-0 text-[13px] font-semibold text-app-accentText hover:underline"
                        >
                          Forgot the password?
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {mode === "signup" && (
                  <>
                    <div>
                      <label className="label" htmlFor="auth-confirm">Confirm Password</label>
                      <input
                        id="auth-confirm"
                        type="password"
                        autoComplete="new-password"
                        required
                        className={inputCls}
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        placeholder="••••••"
                      />
                      <p className={helperCls}>Repeat your password.</p>
                    </div>
                    <div>
                      <label className="label" htmlFor="auth-promo">Promo code</label>
                      <input
                        id="auth-promo"
                        className={inputCls}
                        value={promo}
                        onChange={(e) => setPromo(e.target.value)}
                        placeholder="Optional"
                      />
                      <p className={helperCls}>Have a promo code from an ambassador? Enter it here.</p>
                    </div>
                  </>
                )}

                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-[#3A1A1A] dark:text-[#FF8A80]">
                    {error}
                  </p>
                )}

                <button type="submit" disabled={busy} className="btn-primary w-full !rounded-xl !py-3.5 !text-[15px] disabled:opacity-60 max-lg:!h-10 max-lg:!rounded-[10px] max-lg:!py-0">
                  {mode === "signin" ? "Continue" : mode === "signup" ? "Create Account" : "Continue"}
                </button>
              </form>
            )}

            {mode !== "forgot" && (
              <>
                <div className="my-5 flex items-center gap-3 text-[13px] text-app-muted max-lg:my-3">
                  <span className="h-px flex-1 bg-app-border" /> or <span className="h-px flex-1 bg-app-border" />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    if (configured) {
                      const { error: err } = await signInWithGoogle();
                      if (err) setError(err);
                      // On success the browser redirects to Google.
                    } else {
                      setError("Google sign-in is not configured yet. Please use email and password.");
                    }
                  }}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-app-border bg-app-surface2 px-5 py-3.5 text-[15px] font-semibold text-app-text transition hover:border-[#2952FF] max-lg:h-10 max-lg:rounded-[10px] max-lg:py-0"
                >
                  <GoogleG />
                  Continue with Google
                </button>
              </>
            )}

            <p className="mt-5 text-center text-[15px] text-app-text max-lg:mt-3">
              {mode === "signin" ? (
                <>Don&apos;t have an account? <button onClick={() => switchMode("signup")} className="font-semibold text-app-accentText hover:underline">Sign up</button></>
              ) : mode === "signup" ? (
                <>Already have an account? <button onClick={() => switchMode("signin")} className="font-semibold text-app-accentText hover:underline">Login</button></>
              ) : (
                <button onClick={() => switchMode("signin")} className="font-semibold text-app-accentText hover:underline">Back to sign in</button>
              )}
            </p>

            <p className="mt-3 text-center text-[13px] leading-relaxed text-app-muted max-lg:mt-2 max-lg:text-left">
              By continuing you agree to our{" "}
              <Link href="/terms" onClick={close} className="underline-offset-2 hover:underline">Terms</Link>{" "}
              and acknowledge our{" "}
              <Link href="/privacy" onClick={close} className="underline-offset-2 hover:underline">Privacy Policy</Link>.
            </p>

                    </>
      </div>
    </div>
  );
}
