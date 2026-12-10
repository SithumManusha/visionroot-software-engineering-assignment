import { describe, expect, it } from 'vitest';
import { registerSchema } from '../../src/modules/auth/auth.schemas';
import { createRequestSchema, listRequestsQuerySchema, updateRequestSchema } from '../../src/modules/requests/request.schemas';

describe('registerSchema', () => {
  it('normalises email to lower case and trims name', () => {
    const r = registerSchema.parse({ name: '  Kamal ', email: 'Kamal@Example.COM', password: 'Secret123' });
    expect(r).toMatchObject({ name: 'Kamal', email: 'kamal@example.com' });
  });

  it('rejects weak passwords', () => {
    expect(registerSchema.safeParse({ name: 'Kamal', email: 'k@e.com', password: 'short1' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Kamal', email: 'k@e.com', password: 'onlyletters' }).success).toBe(false);
  });
});

describe('createRequestSchema', () => {
  it('defaults priority to MEDIUM', () => {
    const r = createRequestSchema.parse({ title: 'Broken link', description: 'The help link on home is broken.', category: 'OTHER' });
    expect(r.priority).toBe('MEDIUM');
  });

  it('rejects unknown category', () => {
    const r = createRequestSchema.safeParse({ title: 'abc', description: 'long enough text', category: 'FOOD' });
    expect(r.success).toBe(false);
  });
});

describe('updateRequestSchema', () => {
  it('rejects an empty body', () => {
    expect(updateRequestSchema.safeParse({}).success).toBe(false);
  });

  it('does not allow changing status through edit', () => {
    expect(updateRequestSchema.safeParse({ status: 'RESOLVED' }).success).toBe(false);
  });
});

describe('listRequestsQuerySchema', () => {
  it('applies paging and sorting defaults and converts strings to numbers', () => {
    expect(listRequestsQuerySchema.parse({ page: '2' })).toMatchObject({ page: 2, limit: 10, sortBy: 'createdAt', order: 'desc' });
  });

  it('caps limit at 100', () => {
    expect(listRequestsQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});
