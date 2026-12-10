"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { PriorityText, StatusBadge } from "@/components/Badges";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Attachments } from "@/components/Attachments";
import { ErrorState, Spinner } from "@/components/States";
import { useToast } from "@/components/Toast";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, label, NEXT_STATUSES } from "@/lib/constants";
import type { ServiceRequestDetail, Status } from "@/lib/types";

const actionLabel: Record<Status, string> = {
  PENDING: "Move to Pending",
  IN_PROGRESS: "Start progress",
  RESOLVED: "Mark resolved",
  CANCELLED: "Cancel request",
};

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const [request, setRequest] = useState<ServiceRequestDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Status | null>(null); // status waiting for confirmation
  const [busy, setBusy] = useState(false);

  const [reloadCount, setReloadCount] = useState(0);
  const load = useCallback(() => setReloadCount((c) => c + 1), []);

  useEffect(() => {
    api<{ data: ServiceRequestDetail }>(`/requests/${id}`)
      .then((r) => {
        setRequest(r.data);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load request"));
  }, [id, reloadCount]);

  async function changeStatus(status: Status) {
    setBusy(true);
    try {
      await api(`/requests/${id}/status`, { method: "PATCH", body: { status } });
      toast(`Status changed to ${label(status)}`);
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Could not change status", "error");
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  const isAdmin = user?.role === "ADMIN";
  const isOwner = request && user && request.ownerId === user.id;
  // Which buttons to show. The backend re-checks all of this.
  const actions: Status[] = !request
    ? []
    : isAdmin
      ? NEXT_STATUSES[request.status]
      : isOwner && request.status === "PENDING"
        ? ["CANCELLED"]
        : [];
  const canEdit = !!request && !!isOwner && request.status === "PENDING";

  return (
    <RequireAuth>
      <Link href={isAdmin ? "/admin" : "/dashboard"} className="text-sm text-slate-500 hover:text-slate-700">
        ← Back to {isAdmin ? "all requests" : "my requests"}
      </Link>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !request ? (
        <Spinner />
      ) : (
        <div className="mt-3 grid gap-6 lg:grid-cols-3">
          <section className="card p-6 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="text-2xl font-semibold break-words text-ink">{request.title}</h1>
              <StatusBadge status={request.status} />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium">{label(request.category)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Priority</dt>
                <dd><PriorityText priority={request.priority} /></dd>
              </div>
              <div>
                <dt className="text-slate-500">Created</dt>
                <dd>{formatDate(request.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Updated</dt>
                <dd>{formatDate(request.updatedAt)}</dd>
              </div>
              {isAdmin && (
                <div className="col-span-2 sm:col-span-4">
                  <dt className="text-slate-500">Requested by</dt>
                  <dd>{request.owner.name} ({request.owner.email})</dd>
                </div>
              )}
            </dl>

            <h2 className="mt-6 mb-2 text-sm font-medium text-slate-500">Description</h2>
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-700">{request.description}</p>

            {user && (
              <Attachments
                requestId={request.id}
                attachments={request.attachments}
                canModify={request.status !== "RESOLVED" && request.status !== "CANCELLED"}
                user={user}
                onChange={load}
              />
            )}

            {(canEdit || actions.length > 0) && (
              <div className="mt-8 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
                {canEdit && <Link href={`/requests/${id}/edit`} className="btn-secondary">Edit</Link>}
                {actions.map((s) => (
                  <button key={s} className={s === "CANCELLED" ? "btn-danger" : "btn-primary"} onClick={() => setPending(s)} disabled={busy}>
                    {actionLabel[s]}
                  </button>
                ))}
              </div>
            )}
            {!canEdit && actions.length === 0 && (
              <p className="mt-8 border-t border-slate-100 pt-6 text-sm text-slate-500">
                {request.status === "RESOLVED" || request.status === "CANCELLED"
                  ? `This request is ${label(request.status).toLowerCase()} and can no longer be changed.`
                  : "This request is being handled by the support team."}
              </p>
            )}
          </section>

          <aside className="card p-6">
            <h2 className="mb-4 font-medium text-ink">Activity</h2>
            <ol className="relative space-y-5 border-l border-slate-200 pl-5">
              {request.history.map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-surface" />
                  <p className="text-sm">
                    {h.fromStatus ? (
                      <>
                        <b>{label(h.fromStatus)}</b> → <b>{label(h.toStatus)}</b>
                      </>
                    ) : (
                      <>Request created</>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {h.changedBy.name} · {formatDate(h.changedAt)}
                  </p>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={pending ? actionLabel[pending] + "?" : ""}
        message={
          pending === "CANCELLED"
            ? "Cancelled requests cannot be reopened. Are you sure?"
            : pending === "RESOLVED"
              ? "Resolved is a final status. Are you sure?"
              : `Change the status to ${pending ? label(pending) : ""}?`
        }
        confirmLabel={pending ? actionLabel[pending] : ""}
        danger={pending === "CANCELLED"}
        busy={busy}
        onConfirm={() => pending && changeStatus(pending)}
        onClose={() => setPending(null)}
      />
    </RequireAuth>
  );
}
