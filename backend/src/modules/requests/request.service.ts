import { Prisma, RequestStatus, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { canRoleTransition, isValidTransition } from './statusTransitions';
import type { CreateRequestInput, ListRequestsQuery, UpdateRequestInput } from './request.schemas';

type Actor = { id: string; role: Role };

const requestInclude = {
  owner: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ServiceRequestInclude;

/**
 * Load a request and check the actor may see it.
 * A USER asking for someone else's request gets 404 (not 403) so we don't reveal that it exists.
 */
async function getAccessibleRequest(id: string, actor: Actor) {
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
  const history = await prisma.requestStatusHistory.findMany({
    where: { requestId: id },
    orderBy: { changedAt: 'asc' },
    include: { changedBy: { select: { id: true, name: true, role: true } } },
  });
  return { ...request, history };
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

  return prisma.$transaction(async (tx) => {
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
}

/** DELETE = cancel. We keep the record (soft cancel) so history is never lost. */
export function cancelRequest(id: string, actor: Actor) {
  return changeStatus(id, RequestStatus.CANCELLED, actor);
}

/** Small summary for dashboards: count of requests per status. */
export async function getStats(actor: Actor) {
  const where = actor.role === Role.ADMIN ? {} : { ownerId: actor.id };
  const groups = await prisma.serviceRequest.groupBy({ by: ['status'], where, _count: { _all: true } });
  const byStatus = Object.fromEntries(Object.values(RequestStatus).map((s) => [s, 0])) as Record<RequestStatus, number>;
  for (const g of groups) byStatus[g.status] = g._count._all;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return { total, byStatus };
}
