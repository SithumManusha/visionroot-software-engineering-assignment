"use client";

import { useState } from "react";
import { defaultFilters, useRequests } from "@/lib/useRequests";
import { Pagination } from "./Pagination";
import { RequestFiltersBar } from "./RequestFiltersBar";
import { RequestTable } from "./RequestTable";
import { EmptyState, ErrorState, Spinner } from "./States";
import { StatsCards } from "./StatsCards";
import { DashboardCharts } from "./Charts";

/** Stats + filters + table + pagination. Used by both the user dashboard and the admin dashboard. */
export function RequestsView({ isAdmin, emptyAction }: { isAdmin: boolean; emptyAction?: React.ReactNode }) {
  const [filters, setFilters] = useState(defaultFilters);
  const { result, stats, loading, error, reload } = useRequests(filters);
  const filtered = !!(filters.search || filters.status || filters.category || filters.priority);

  return (
    <div className="space-y-6">
      <StatsCards stats={stats} />
      <DashboardCharts stats={stats} />
      <div className="card overflow-hidden">
        <RequestFiltersBar filters={filters} onChange={setFilters} />
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : loading && !result ? (
          <Spinner label="Loading requests..." />
        ) : result && result.data.length === 0 ? (
          <EmptyState title={filtered ? "No requests match your filters" : "No service requests yet"}>
            {!filtered && emptyAction}
          </EmptyState>
        ) : result ? (
          <div className={loading ? "opacity-60 transition-opacity" : ""}>
            <RequestTable requests={result.data} showOwner={isAdmin} />
            <Pagination meta={result.meta} onPage={(page) => setFilters({ ...filters, page })} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
