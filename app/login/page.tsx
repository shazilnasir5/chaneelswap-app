"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useStore } from "@/lib/store";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const { openAuth } = useAuth();
  const { user } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace("/");
    else openAuth("signin");
  }, [user, openAuth, router]);

  return (
    <div className="mx-auto max-w-site px-4 py-20 text-center sm:px-6">
      <h1 className="text-2xl font-extrabold text-app-text">Sign in to ChaneelSwap</h1>
      <p className="mt-2 text-sm text-app-muted">Use the sign-in window to continue.</p>
      <button className="btn-primary mt-5" onClick={() => openAuth("signin")}>Open sign in</button>
    </div>
  );
}
