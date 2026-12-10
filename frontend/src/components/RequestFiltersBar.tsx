"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, label, PRIORITIES, STATUSES } from "@/lib/constants";
import type { RequestFilters } from "@/lib/useRequests";

const SORTS = [
  { value: "createdAt", label: "Created date" },
  { value: "updatedAt", label: "Last updated" },
  { value: "priority", label: "Priority" },
  { value: "status", label: "Status" },
  { value: "title", label: "Title" },
];

export function RequestFiltersBar({
  filters,
  onChange,
}: {
  filters: RequestFilters;
  onChange: (f: RequestFilters) => void;
}) {
  const [search, setSearch] = useState(filters.search);

  // Debounce typing: only search 400ms after the user stops typing.
  useEffect(() => {
    if (search === filters.search) return;
    const t = setTimeout(() => onChange({ ...filters, search, page: 1 }), 400);
    return () => clearTimeout(t);
  }, [search, filters, onChange]);

  const set = (key: keyof RequestFilters, value: string) => onChange({ ...filters, [key]: value, page: 1 });
  const hasFilters = filters.search || filters.status || filters.category || filters.priority;

  return (
    <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-6">
      <input
        type="search"
        className="input lg:col-span-2"
        placeholder="Search title or description..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search requests"
      />
      <select className="input" value={filters.status} onChange={(e) => set("status", e.target.value)} aria-label="Filter by status">
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </select>
      <select className="input" value={filters.category} onChange={(e) => set("category", e.target.value)} aria-label="Filter by category">
        <option value="">All categories</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {label(c)}
          </option>
        ))}
      </select>
      <select className="input" value={filters.priority} onChange={(e) => set("priority", e.target.value)} aria-label="Filter by priority">
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {label(p)}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <select className="input" value={filters.sortBy} onChange={(e) => set("sortBy", e.target.value)} aria-label="Sort by">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          className="btn-secondary px-3"
          onClick={() => onChange({ ...filters, order: filters.order === "asc" ? "desc" : "asc" })}
          aria-label={`Sort ${filters.order === "asc" ? "descending" : "ascending"}`}
          title={filters.order === "asc" ? "Ascending" : "Descending"}
        >
          {filters.order === "asc" ? "↑" : "↓"}
        </button>
      </div>
      {hasFilters && (
        <button
          className="justify-self-start text-sm text-brand-700 hover:underline lg:col-span-6"
          onClick={() => {
            setSearch("");
            onChange({ ...filters, search: "", status: "", category: "", priority: "", page: 1 });
          }}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
