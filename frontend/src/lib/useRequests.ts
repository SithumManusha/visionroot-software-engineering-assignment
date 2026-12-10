"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";
import type { Paginated, ServiceRequest, Stats } from "./types";

export interface RequestFilters {
  page: number;
  limit: number;
  search: string;
  status: string;
  category: string;
  priority: string;
  sortBy: string;
  order: "asc" | "desc";
}

export const defaultFilters: RequestFilters = {
  page: 1,
  limit: 10,
  search: "",
  status: "",
  category: "",
  priority: "",
  sortBy: "createdAt",
  order: "desc",
};

interface Loaded {
  key: string; // which filters this result belongs to
  result: Paginated<ServiceRequest> | null;
  stats: Stats | null;
  error: string | null;
}

/**
 * Loads a page of requests + status stats whenever the filters change.
 * If the user changes filters quickly, results of older (stale) calls are ignored.
 */
export function useRequests(filters: RequestFilters) {
  const [reloadCount, setReloadCount] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = JSON.stringify(filters) + reloadCount;

  useEffect(() => {
    let stale = false;
    Promise.all([
      api<Paginated<ServiceRequest>>("/requests", { query: { ...filters } }),
      api<{ data: Stats }>("/requests/stats"),
    ])
      .then(([list, s]) => {
        if (!stale) setLoaded({ key, result: list, stats: s.data, error: null });
      })
      .catch((e) => {
        if (!stale)
          setLoaded((prev) => ({
            key,
            result: prev?.result ?? null,
            stats: prev?.stats ?? null,
            error: e instanceof ApiError ? e.message : "Failed to load requests",
          }));
      });
    return () => {
      stale = true;
    };
  }, [filters, key]);

  const reload = useCallback(() => setReloadCount((c) => c + 1), []);

  return {
    result: loaded?.result ?? null,
    stats: loaded?.stats ?? null,
    error: loaded?.key === key ? loaded.error : null,
    loading: loaded?.key !== key,
    reload,
  };
}
