import type { Category, Priority, Status } from "./types";

export const STATUSES: Status[] = ["PENDING", "IN_PROGRESS", "RESOLVED", "CANCELLED"];
export const CATEGORIES: Category[] = ["TECHNICAL", "BILLING", "ACCOUNT", "OTHER"];
export const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

// Display only: used to show the right buttons. The backend is the one that ENFORCES these rules.
export const NEXT_STATUSES: Record<Status, Status[]> = {
  PENDING: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["RESOLVED", "CANCELLED"],
  RESOLVED: [],
  CANCELLED: [],
};

export const label = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
