import { label } from "@/lib/constants";
import type { Priority, Status } from "@/lib/types";

const statusStyle: Record<Status, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  IN_PROGRESS: "bg-sky-50 text-sky-700 ring-sky-600/20",
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const priorityStyle: Record<Priority, string> = {
  LOW: "text-slate-500",
  MEDIUM: "text-sky-700",
  HIGH: "text-orange-600",
  URGENT: "text-rose-600 font-semibold",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${statusStyle[status]}`}>
      {label(status)}
    </span>
  );
}

export function PriorityText({ priority }: { priority: Priority }) {
  return <span className={`text-xs uppercase tracking-wide ${priorityStyle[priority]}`}>{label(priority)}</span>;
}
