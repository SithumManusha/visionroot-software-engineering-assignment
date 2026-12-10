"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { RequestForm, type RequestFormValues } from "@/components/RequestForm";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/api";
import type { ServiceRequest } from "@/lib/types";

export default function NewRequestPage() {
  const router = useRouter();
  const toast = useToast();

  async function create(values: RequestFormValues) {
    const res = await api<{ data: ServiceRequest }>("/requests", { method: "POST", body: values });
    toast("Request created. You can now attach files.");
    router.push(`/requests/${res.data.id}`);
  }

  return (
    <RequireAuth role="USER">
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-700">← Back to my requests</Link>
        <h1 className="mt-2 mb-6 text-2xl font-semibold text-ink">New service request</h1>
        <div className="card p-6">
          <RequestForm submitLabel="Submit request" onSubmit={create} onCancel={() => router.push("/dashboard")} />
        </div>
      </div>
    </RequireAuth>
  );
}
