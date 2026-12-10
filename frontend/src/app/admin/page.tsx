"use client";

import { RequireAuth } from "@/components/RequireAuth";
import { RequestsView } from "@/components/RequestsView";

export default function AdminPage() {
  return (
    <RequireAuth role="ADMIN">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">Admin dashboard</h1>
        <p className="text-sm text-slate-500">All service requests. Search, filter, sort and open a request to update its status.</p>
      </div>
      <RequestsView isAdmin />
    </RequireAuth>
  );
}
