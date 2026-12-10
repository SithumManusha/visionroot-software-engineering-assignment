import { z } from 'zod';
import { RequestCategory, RequestPriority, RequestStatus } from '@prisma/client';

export const idParamSchema = z.object({ id: z.uuid('Invalid id') });

const requestFields = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(5000),
  category: z.enum(RequestCategory),
  priority: z.enum(RequestPriority),
});

export const createRequestSchema = requestFields.extend({
  priority: requestFields.shape.priority.default(RequestPriority.MEDIUM),
});

// Edit: same fields, all optional (no defaults, so untouched fields stay as they are),
// but at least one must be sent. Status is NOT editable here – it has its own endpoint.
export const updateRequestSchema = requestFields
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' });

export const updateStatusSchema = z.object({ status: z.enum(RequestStatus) });

export const SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'priority', 'status', 'category'] as const;

export const listRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.enum(RequestStatus).optional(),
  category: z.enum(RequestCategory).optional(),
  priority: z.enum(RequestPriority).optional(),
  sortBy: z.enum(SORT_FIELDS).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type UpdateRequestInput = z.infer<typeof updateRequestSchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
