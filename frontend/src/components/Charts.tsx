import { CATEGORIES, label, PRIORITIES, STATUSES } from "@/lib/constants";
import type { Stats } from "@/lib/types";

const statusColor: Record<string, string> = {
  PENDING: "bg-amber-400",
  IN_PROGRESS: "bg-sky-500",
  RESOLVED: "bg-emerald-500",
  CANCELLED: "bg-slate-400",
};
const priorityColor: Record<string, string> = {
  LOW: "bg-slate-400",
  MEDIUM: "bg-sky-500",
  HIGH: "bg-orange-500",
  URGENT: "bg-rose-500",
};

/** Simple accessible horizontal bar chart (plain HTML + CSS, no chart library). */
export function BarChart({
  title,
  data,
  colors,
}: {
  title: string;
  data: { key: string; value: number }[];
  colors?: Record<string, string>;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <figure className="card p-4">
      <figcaption className="mb-3 text-sm font-medium text-ink">{title}</figcaption>
      <ul className="space-y-2.5">
        {data.map((d) => {
          const pct = total ? Math.round((d.value / total) * 100) : 0;
          return (
            <li key={d.key} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-xs">
              <span className="text-slate-600">{label(d.key)}</span>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                role="meter"
                aria-label={`${label(d.key)}: ${d.value}`}
                aria-valuenow={d.value}
                aria-valuemin={0}
                aria-valuemax={max}
              >
                <div
                  className={`h-full rounded-full transition-all ${colors?.[d.key] ?? "bg-brand-500"}`}
                  style={{ width: `${(d.value / max) * 100}%` }}
                />
              </div>
              <span className="text-right text-slate-700 tabular-nums">
                {d.value} <span className="text-slate-400">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

export function DashboardCharts({ stats }: { stats: Stats | null }) {
  if (!stats || stats.total === 0) return null;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <BarChart title="By status" colors={statusColor} data={STATUSES.map((k) => ({ key: k, value: stats.byStatus[k] }))} />
      <BarChart title="By category" data={CATEGORIES.map((k) => ({ key: k, value: stats.byCategory[k] }))} />
      <BarChart title="By priority" colors={priorityColor} data={PRIORITIES.map((k) => ({ key: k, value: stats.byPriority[k] }))} />
    </div>
  );
}
