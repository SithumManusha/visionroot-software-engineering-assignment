import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { publicUserSelect } from './user.select';
import type { ListUsersQuery, UpdateUserInput } from './user.schemas';

export async function listUsers({ page, limit, search, role }: ListUsersQuery) {
  const where: Prisma.UserWhereInput = {
    ...(role && { role }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: { ...publicUserSelect, _count: { select: { requests: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { data: users, meta: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 } };
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: { ...publicUserSelect, _count: { select: { requests: true } } },
  });
  if (!user) throw AppError.notFound('User');
  return user;
}

export async function updateUser(id: string, input: UpdateUserInput, actorId: string) {
  // Safety: an admin cannot lock themselves out (demote or disable their own account).
  if (id === actorId) throw AppError.badRequest('You cannot change your own role or status');
  await getUser(id);
  return prisma.user.update({ where: { id }, data: input, select: publicUserSelect });
}
