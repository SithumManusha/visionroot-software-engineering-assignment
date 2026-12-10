import { RequestStatus, Role } from '@prisma/client';

/**
 * The status workflow (business rules) lives in ONE place so it is easy to read,
 * test and change. The backend enforces it – the frontend only uses it for display.
 *
 *   PENDING ──► IN_PROGRESS ──► RESOLVED (final)
 *      │              │
 *      └──► CANCELLED ◄┘          (final)
 */
export const ALLOWED_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  PENDING: [RequestStatus.IN_PROGRESS, RequestStatus.CANCELLED],
  IN_PROGRESS: [RequestStatus.RESOLVED, RequestStatus.CANCELLED],
  RESOLVED: [],
  CANCELLED: [],
};

export const FINAL_STATUSES: readonly RequestStatus[] = [RequestStatus.RESOLVED, RequestStatus.CANCELLED];

export function isValidTransition(from: RequestStatus, to: RequestStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Who may perform which transition:
 * - ADMIN: any valid transition.
 * - USER: only PENDING -> CANCELLED (and only on their own request; ownership is checked in the service).
 */
export function canRoleTransition(role: Role, from: RequestStatus, to: RequestStatus): boolean {
  if (!isValidTransition(from, to)) return false;
  if (role === Role.ADMIN) return true;
  return from === RequestStatus.PENDING && to === RequestStatus.CANCELLED;
}
