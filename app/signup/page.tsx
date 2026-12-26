"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useStore } from "@/lib/store";
import { useRouter } from "next/navigation";

export default function SignupPage() {
  const { openAuth } = useAuth();
  const { user } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace("/");
    else openAuth("signup");
  }, [user, openAuth, router]);

  return (
    <div className="mx-auto max-w-site px-4 py-20 text-center sm:px-6">
      <h1 className="text-2xl font-extrabold text-app-text">Create your ChaneelSwap account</h1>
      <p className="mt-2 text-sm text-app-muted">Use the sign-up window to get started.</p>
      <button className="btn-primary mt-5" onClick={() => openAuth("signup")}>Open sign up</button>
    </div>
  );
}
