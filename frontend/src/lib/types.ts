export type Role = "USER" | "ADMIN";
export type Status = "PENDING" | "IN_PROGRESS" | "RESOLVED" | "CANCELLED";
export type Category = "TECHNICAL" | "BILLING" | "ACCOUNT" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { requests: number };
}

export interface ServiceRequest {
  id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: Status;
  ownerId: string;
  owner: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
  _count?: { attachments: number };
}

export interface Attachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedBy: { id: string; name: string };
}

export interface HistoryEntry {
  id: string;
  fromStatus: Status | null;
  toStatus: Status;
  changedAt: string;
  changedBy: { id: string; name: string; role: Role };
}

export interface ServiceRequestDetail extends ServiceRequest {
  history: HistoryEntry[];
  attachments: Attachment[];
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface Stats {
  total: number;
  byStatus: Record<Status, number>;
  byCategory: Record<Category, number>;
  byPriority: Record<Priority, number>;
}
