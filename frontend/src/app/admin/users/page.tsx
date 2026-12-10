"use client";

import { useCallback, useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Pagination } from "@/components/Pagination";
import { EmptyState, ErrorState, Spinner } from "@/components/States";
import { useToast } from "@/components/Toast";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/constants";
import type { Paginated, Role, User } from "@/lib/types";

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [result, setResult] = useState<Paginated<User> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const key = `${page}|${query}|${role}|${reloadCount}`;
  const loading = loadedKey !== key;

  // Debounce the search box: query the API 400ms after typing stops.
  useEffect(() => {
    if (search === query) return;
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [search, query]);

  const load = useCallback(() => setReloadCount((c) => c + 1), []);

  useEffect(() => {
    let stale = false;
    api<Paginated<User>>("/users", { query: { page, limit: 10, search: query, role } })
      .then((r) => {
        if (stale) return;
        setResult(r);
        setError(null);
      })
      .catch((e) => !stale && setError(e instanceof ApiError ? e.message : "Failed to load users"))
      .finally(() => !stale && setLoadedKey(key));
    return () => {
      stale = true;
    };
  }, [page, query, role, key]);

  async function update(u: User, body: { role?: Role; isActive?: boolean }, message: string) {
    try {
      await api(`/users/${u.id}`, { method: "PATCH", body });
      toast(message);
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Update failed", "error");
    }
  }

  return (
    <RequireAuth role="ADMIN">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-ink">Users</h1>
        <p className="text-sm text-slate-500">View accounts, change roles and enable or disable access.</p>
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-3">
          <input type="search" className="input sm:col-span-2" placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
          <select className="input" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter by role">
            <option value="">All roles</option>
            <option value="USER">User</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : loading && !result ? (
          <Spinner label="Loading users..." />
        ) : result && result.data.length === 0 ? (
          <EmptyState title="No users found" />
        ) : result ? (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Requests</th>
                    <th className="hidden px-4 py-3 md:table-cell">Joined</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.data.map((u) => {
                    const self = u.id === me?.id;
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-ink">{u.name}{self && <span className="ml-1 text-xs text-slate-400">(you)</span>}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${u.role === "ADMIN" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-600"}`}>{u.role}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={u.isActive ? "text-emerald-700" : "text-rose-600"}>{u.isActive ? "Active" : "Disabled"}</span>
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">{u._count?.requests ?? 0}</td>
                        <td className="hidden px-4 py-3 whitespace-nowrap text-slate-500 md:table-cell">{formatDate(u.createdAt)}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!self && (
                            <div className="inline-flex gap-2">
                              <button
                                className="btn-secondary px-2.5 py-1 text-xs"
                                onClick={() => update(u, { role: u.role === "ADMIN" ? "USER" : "ADMIN" }, `${u.name} is now ${u.role === "ADMIN" ? "a user" : "an admin"}`)}
                              >
                                {u.role === "ADMIN" ? "Make user" : "Make admin"}
                              </button>
                              <button
                                className={`${u.isActive ? "btn-danger" : "btn-primary"} px-2.5 py-1 text-xs`}
                                onClick={() => update(u, { isActive: !u.isActive }, `${u.name} ${u.isActive ? "disabled" : "enabled"}`)}
                              >
                                {u.isActive ? "Disable" : "Enable"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination meta={result.meta} onPage={setPage} />
          </>
        ) : null}
      </div>
    </RequireAuth>
  );
}
