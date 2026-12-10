import Link from "next/link";
import { formatDate, label } from "@/lib/constants";
import type { ServiceRequest } from "@/lib/types";
import { PriorityText, StatusBadge } from "./Badges";

/** Table on desktop, stacked cards on mobile. */
export function RequestTable({ requests, showOwner }: { requests: ServiceRequest[]; showOwner?: boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Title</th>
              {showOwner && <th className="px-4 py-3">Requested by</th>}
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="max-w-xs px-4 py-3">
                  <Link href={`/requests/${r.id}`} className="font-medium text-ink hover:text-brand-700 hover:underline">
                    <span className="line-clamp-1">{r.title}</span>
                  </Link>
                </td>
                {showOwner && (
                  <td className="px-4 py-3 text-slate-600">
                    <div>{r.owner.name}</div>
                    <div className="text-xs text-slate-400">{r.owner.email}</div>
                  </td>
                )}
                <td className="px-4 py-3 text-slate-600">{label(r.category)}</td>
                <td className="px-4 py-3">
                  <PriorityText priority={r.priority} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(r.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {requests.map((r) => (
          <li key={r.id}>
            <Link href={`/requests/${r.id}`} className="block px-4 py-3 hover:bg-slate-50">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium text-ink">{r.title}</p>
                <StatusBadge status={r.status} />
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                <span>{label(r.category)}</span>
                <PriorityText priority={r.priority} />
                {showOwner && <span>{r.owner.name}</span>}
                <span>{formatDate(r.createdAt)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
