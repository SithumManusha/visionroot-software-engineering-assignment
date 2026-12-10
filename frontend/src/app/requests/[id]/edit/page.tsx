"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { RequestForm, type RequestFormValues } from "@/components/RequestForm";
import { ErrorState, Spinner } from "@/components/States";
import { useToast } from "@/components/Toast";
import { api, ApiError } from "@/lib/api";
import type { ServiceRequest } from "@/lib/types";

export default function EditRequestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ data: ServiceRequest }>(`/requests/${id}`)
      .then((r) => {
        if (r.data.status !== "PENDING") setError("Only PENDING requests can be edited.");
        else setRequest(r.data);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Failed to load request"));
  }, [id]);

  async function save(values: RequestFormValues) {
    await api(`/requests/${id}`, { method: "PUT", body: values });
    toast("Request updated");
    router.push(`/requests/${id}`);
  }

  return (
    <RequireAuth role="USER">
      <div className="mx-auto max-w-2xl">
        <Link href={`/requests/${id}`} className="text-sm text-slate-500 hover:text-slate-700">← Back to request</Link>
        <h1 className="mt-2 mb-6 text-2xl font-semibold text-ink">Edit request</h1>
        <div className="card p-6">
          {error ? (
            <ErrorState message={error} />
          ) : !request ? (
            <Spinner />
          ) : (
            <RequestForm
              initial={{ title: request.title, description: request.description, category: request.category, priority: request.priority }}
              submitLabel="Save changes"
              onSubmit={save}
              onCancel={() => router.push(`/requests/${id}`)}
            />
          )}
        </div>
      </div>
    </RequireAuth>
  );
}
