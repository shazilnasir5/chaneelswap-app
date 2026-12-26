"use client";

// Protected-route helper (Phase 2 Stage A).
// Wrap a page's content: signed-out visitors are redirected
// to /login (which opens the sign-in modal); requireAdmin
// additionally requires profiles.role = 'admin'.
// Works in both modes: Supabase session when configured,
// demo store session otherwise. Not yet applied to pages —
// existing pages keep their current guards; adopt per page.

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, useAuthSession } from "@/lib/auth";
import { useStore } from "@/lib/store";

export default function ProtectedRoute({
  children,
  requireAdmin = false,
  redirectTo = "/login",
  fallback = null,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
  redirectTo?: string;
  fallback?: React.ReactNode;
}) {
  const router = useRouter();
  const { user: storeUser, ready } = useStore();
  const auth = useAuthSession();
  const configured = isSupabaseConfigured();

  const loading = configured ? auth.loading : !ready;
  const user = configured ? auth.user : storeUser;
  const allowed = Boolean(user) && (!requireAdmin || user?.role === "admin");

  useEffect(() => {
    if (!loading && !allowed) router.replace(redirectTo);
  }, [loading, allowed, redirectTo, router]);

  if (loading || !allowed) return <>{fallback}</>;
  return <>{children}</>;
}
