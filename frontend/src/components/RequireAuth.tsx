"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homeFor, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { Spinner } from "./States";

/**
 * Client-side guard for pages: sends guests to /login and wrong roles to their home page.
 * This is only for user experience – the real protection is on the backend (JWT + role checks).
 */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (role && user.role !== role) router.replace(homeFor(user));
  }, [user, loading, role, router]);

  if (loading || !user || (role && user.role !== role)) return <Spinner />;
  return <>{children}</>;
}
