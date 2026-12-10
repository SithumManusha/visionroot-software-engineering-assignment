import { z } from 'zod';
import { Role } from '@prisma/client';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  role: z.enum(Role).optional(),
});

export const updateUserSchema = z
  .object({ role: z.enum(Role).optional(), isActive: z.boolean().optional() })
  .strict()
  .refine((d) => d.role !== undefined || d.isActive !== undefined, { message: 'Provide role or isActive' });

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
