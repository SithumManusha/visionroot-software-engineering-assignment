import { label, STATUSES } from "@/lib/constants";
import type { Stats } from "@/lib/types";

const accent: Record<string, string> = {
  PENDING: "border-l-amber-400",
  IN_PROGRESS: "border-l-sky-400",
  RESOLVED: "border-l-emerald-400",
  CANCELLED: "border-l-slate-300",
};

export function StatsCards({ stats }: { stats: Stats | null }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <div className="card border-l-4 border-l-brand-600 p-4">
        <p className="text-xs text-slate-500">Total</p>
        <p className="mt-1 text-2xl font-semibold text-ink">{stats?.total ?? "–"}</p>
      </div>
      {STATUSES.map((s) => (
        <div key={s} className={`card border-l-4 p-4 ${accent[s]}`}>
          <p className="text-xs text-slate-500">{label(s)}</p>
          <p className="mt-1 text-2xl font-semibold text-ink">{stats?.byStatus[s] ?? "–"}</p>
        </div>
      ))}
    </div>
  );
}
