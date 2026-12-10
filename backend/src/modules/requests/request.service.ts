import { Prisma, RequestCategory, RequestPriority, RequestStatus, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { canRoleTransition, FINAL_STATUSES, isValidTransition } from './statusTransitions';
import { notifyStatusChange } from '../notifications/notification.service';
import type { CreateRequestInput, ListRequestsQuery, UpdateRequestInput } from './request.schemas';

type Actor = { id: string; role: Role };

const requestInclude = {
  owner: { select: { id: true, name: true, email: true } },
  _count: { select: { attachments: true } },
} satisfies Prisma.ServiceRequestInclude;

/**
 * Load a request and check the actor may see it.
 * A USER asking for someone else's request gets 404 (not 403) so we don't reveal that it exists.
 */
export async function getAccessibleRequest(id: string, actor: Actor) {
  const request = await prisma.serviceRequest.findUnique({ where: { id }, include: requestInclude });
  if (!request) throw AppError.notFound('Service request');
  if (actor.role !== Role.ADMIN && request.ownerId !== actor.id) throw AppError.notFound('Service request');
  return request;
}

export async function createRequest(input: CreateRequestInput, actor: Actor) {
  // Create the request and its first history row in one transaction.
  return prisma.$transaction(async (tx) => {
    const request = await tx.serviceRequest.create({
      data: { ...input, ownerId: actor.id },
      include: requestInclude,
    });
    await tx.requestStatusHistory.create({
      data: { requestId: request.id, fromStatus: null, toStatus: RequestStatus.PENDING, changedById: actor.id },
    });
    return request;
  });
}

export async function listRequests(query: ListRequestsQuery, actor: Actor) {
  const { page, limit, search, status, category, priority, sortBy, order } = query;

  const where: Prisma.ServiceRequestWhereInput = {
    // A normal user only ever sees their own requests.
    ...(actor.role !== Role.ADMIN && { ownerId: actor.id }),
    ...(status && { status }),
    ...(category && { category }),
    ...(priority && { priority }),
    ...(search && {
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, items] = await prisma.$transaction([
    prisma.serviceRequest.count({ where }),
    prisma.serviceRequest.findMany({
      where,
      include: requestInclude,
      // secondary sort on id keeps paging stable when values are equal
      orderBy: [{ [sortBy]: order }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    data: items,
    meta: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 },
  };
}

export async function getRequestById(id: string, actor: Actor) {
  const request = await getAccessibleRequest(id, actor);
  const [history, attachments] = await Promise.all([
    prisma.requestStatusHistory.findMany({
      where: { requestId: id },
      orderBy: { changedAt: 'asc' },
      include: { changedBy: { select: { id: true, name: true, role: true } } },
    }),
    prisma.attachment.findMany({
      where: { requestId: id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        uploadedBy: { select: { id: true, name: true } },
      },
    }),
  ]);
  return { ...request, history, attachments };
}

export async function updateRequest(id: string, input: UpdateRequestInput, actor: Actor) {
  const request = await getAccessibleRequest(id, actor);

  // Business rule: only the owner can edit, and only while it is still PENDING.
  if (request.ownerId !== actor.id) throw AppError.forbidden('Only the owner can edit this request');
  if (request.status !== RequestStatus.PENDING) {
    throw AppError.conflict('Only PENDING requests can be edited', 'REQUEST_NOT_EDITABLE');
  }

  return prisma.serviceRequest.update({ where: { id }, data: input, include: requestInclude });
}

export async function changeStatus(id: string, to: RequestStatus, actor: Actor) {
  const request = await getAccessibleRequest(id, actor);
  const from = request.status;

  if (!isValidTransition(from, to)) {
    throw AppError.conflict(`Cannot change status from ${from} to ${to}`, 'INVALID_STATUS_TRANSITION');
  }
  if (!canRoleTransition(actor.role, from, to)) {
    throw AppError.forbidden('You can only cancel your own PENDING requests');
  }

  const updated = await prisma.$transaction(async (tx) => {
    // "where status = from" guards against two people changing it at the same time.
    const result = await tx.serviceRequest.updateMany({ where: { id, status: from }, data: { status: to } });
    if (result.count === 0) {
      throw AppError.conflict('The request was modified by someone else, please reload', 'STALE_REQUEST');
    }
    await tx.requestStatusHistory.create({
      data: { requestId: id, fromStatus: from, toStatus: to, changedById: actor.id },
    });
    return tx.serviceRequest.findUniqueOrThrow({ where: { id }, include: requestInclude });
  });

  // Email the owner when somebody else (an admin) changed their request. Not awaited on purpose.
  if (updated.ownerId !== actor.id) {
    const changer = await prisma.user.findUnique({ where: { id: actor.id }, select: { name: true } });
    void notifyStatusChange({
      to: updated.owner,
      requestId: id,
      title: updated.title,
      from,
      toStatus: to,
      changedBy: changer?.name ?? 'Support team',
    });
  }
  return updated;
}

/** DELETE = cancel. We keep the record (soft cancel) so history is never lost. */
export function cancelRequest(id: string, actor: Actor) {
  return changeStatus(id, RequestStatus.CANCELLED, actor);
}

/** Summary for dashboards and charts: counts per status, category and priority. */
export async function getStats(actor: Actor) {
  const where = actor.role === Role.ADMIN ? {} : { ownerId: actor.id };
  const [byStatusRows, byCategoryRows, byPriorityRows] = await Promise.all([
    prisma.serviceRequest.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.serviceRequest.groupBy({ by: ['category'], where, _count: { _all: true } }),
    prisma.serviceRequest.groupBy({ by: ['priority'], where, _count: { _all: true } }),
  ]);

  // Start every key at 0 so the frontend always gets the full set.
  const zeros = <T extends string>(values: T[]) => Object.fromEntries(values.map((v) => [v, 0])) as Record<T, number>;
  const byStatus = zeros(Object.values(RequestStatus));
  const byCategory = zeros(Object.values(RequestCategory));
  const byPriority = zeros(Object.values(RequestPriority));
  for (const r of byStatusRows) byStatus[r.status] = r._count._all;
  for (const r of byCategoryRows) byCategory[r.category] = r._count._all;
  for (const r of byPriorityRows) byPriority[r.priority] = r._count._all;

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return { total, byStatus, byCategory, byPriority };
}

export function assertNotFinal(status: RequestStatus) {
  if (FINAL_STATUSES.includes(status)) {
    throw AppError.conflict(`Attachments cannot be changed on a ${status} request`, 'REQUEST_CLOSED');
  }
}
