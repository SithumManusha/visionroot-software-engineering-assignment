"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { homeFor, useAuth } from "@/lib/auth";
import { Spinner } from "@/components/States";

// "/" just sends people to the right place.
export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) router.replace(user ? homeFor(user) : "/login");
  }, [user, loading, router]);
  return <Spinner />;
}
