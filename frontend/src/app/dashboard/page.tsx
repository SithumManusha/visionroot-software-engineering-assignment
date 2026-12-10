"use client";

import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { RequestsView } from "@/components/RequestsView";
import { useAuth } from "@/lib/auth";

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <RequireAuth role="USER">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">My service requests</h1>
          <p className="text-sm text-slate-500">Hi {user?.name}, here is everything you have submitted.</p>
        </div>
        <Link href="/requests/new" className="btn-primary">+ New request</Link>
      </div>
      <RequestsView
        isAdmin={false}
        emptyAction={<Link href="/requests/new" className="font-medium text-brand-700 hover:underline">Create your first request</Link>}
      />
    </RequireAuth>
  );
}
