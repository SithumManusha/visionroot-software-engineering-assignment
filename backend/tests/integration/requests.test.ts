import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, createUserAndLogin, prisma, resetDb, validRequestBody } from '../helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function createRequestAs(auth: Record<string, string>, overrides: Record<string, unknown> = {}) {
  const res = await api().post('/api/requests').set(auth).send({ ...validRequestBody, ...overrides });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; status: string };
}

describe('Creating and viewing requests', () => {
  it('creates a request as PENDING owned by the caller and records history', async () => {
    const { auth, user } = await createUserAndLogin();
    const res = await api().post('/api/requests').set(auth).send(validRequestBody);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: validRequestBody.title, status: 'PENDING', ownerId: user.id });
    expect(res.body.data.createdAt).toBeDefined();

    const detail = await api().get(`/api/requests/${res.body.data.id}`).set(auth);
    expect(detail.body.data.history).toHaveLength(1);
    expect(detail.body.data.history[0]).toMatchObject({ fromStatus: null, toStatus: 'PENDING' });
  });

  it('ignores a status sent on create (always PENDING)', async () => {
    const { auth } = await createUserAndLogin();
    const res = await api().post('/api/requests').set(auth).send({ ...validRequestBody, status: 'RESOLVED' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
  });

  it('validates input', async () => {
    const { auth } = await createUserAndLogin();
    const res = await api().post('/api/requests').set(auth).send({ title: 'x', category: 'NOPE' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('a USER only sees their own requests', async () => {
    const alice = await createUserAndLogin();
    const bob = await createUserAndLogin();
    await createRequestAs(alice.auth);
    await createRequestAs(alice.auth);
    await createRequestAs(bob.auth);

    const res = await api().get('/api/requests').set(alice.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data.every((r: { ownerId: string }) => r.ownerId === alice.user.id)).toBe(true);
  });

  it("returns 404 when a USER opens someone else's request", async () => {
    const alice = await createUserAndLogin();
    const bob = await createUserAndLogin();
    const req = await createRequestAs(bob.auth);
    const res = await api().get(`/api/requests/${req.id}`).set(alice.auth);
    expect(res.status).toBe(404);
  });

  it('an ADMIN can see any request', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    const res = await api().get(`/api/requests/${req.id}`).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.owner.id).toBe(user.user.id);
  });

  it('returns 400 for a malformed id and 404 for an unknown id', async () => {
    const { auth } = await createUserAndLogin();
    expect((await api().get('/api/requests/not-a-uuid').set(auth)).status).toBe(400);
    expect((await api().get('/api/requests/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d').set(auth)).status).toBe(404);
  });
});

describe('Editing requests', () => {
  it('owner can edit a PENDING request', async () => {
    const { auth } = await createUserAndLogin();
    const req = await createRequestAs(auth);
    const res = await api().put(`/api/requests/${req.id}`).set(auth).send({ title: 'Updated title', priority: 'LOW' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Updated title', priority: 'LOW' });
  });

  it('cannot edit once the request is IN_PROGRESS', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });

    const res = await api().put(`/api/requests/${req.id}`).set(user.auth).send({ title: 'Too late now' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('REQUEST_NOT_EDITABLE');
  });

  it("an ADMIN cannot edit a user's request content", async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    const res = await api().put(`/api/requests/${req.id}`).set(admin.auth).send({ title: 'Admin change' });
    expect(res.status).toBe(403);
  });
});

describe('Status transitions (business rules)', () => {
  it('ADMIN moves PENDING -> IN_PROGRESS -> RESOLVED and history is recorded', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);

    const a = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });
    expect(a.status).toBe(200);
    expect(a.body.data.status).toBe('IN_PROGRESS');

    const b = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'RESOLVED' });
    expect(b.status).toBe(200);
    expect(b.body.data.status).toBe('RESOLVED');

    const detail = await api().get(`/api/requests/${req.id}`).set(admin.auth);
    expect(detail.body.data.history.map((h: { toStatus: string }) => h.toStatus)).toEqual(['PENDING', 'IN_PROGRESS', 'RESOLVED']);
  });

  it('rejects PENDING -> RESOLVED with 409', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    const res = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'RESOLVED' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('RESOLVED is final: cannot go back to PENDING or IN_PROGRESS', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });
    await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'RESOLVED' });

    for (const status of ['PENDING', 'IN_PROGRESS', 'CANCELLED']) {
      const res = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status });
      expect(res.status).toBe(409);
    }
  });

  it('CANCELLED is final', async () => {
    const { auth } = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(auth);
    await api().delete(`/api/requests/${req.id}`).set(auth);
    const res = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });
    expect(res.status).toBe(409);
  });

  it('USER can cancel own PENDING request via DELETE (record is kept)', async () => {
    const { auth } = await createUserAndLogin();
    const req = await createRequestAs(auth);
    const res = await api().delete(`/api/requests/${req.id}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(await prisma.serviceRequest.count({ where: { id: req.id } })).toBe(1);
  });

  it('USER can cancel own PENDING request via PATCH status', async () => {
    const { auth } = await createUserAndLogin();
    const req = await createRequestAs(auth);
    const res = await api().patch(`/api/requests/${req.id}/status`).set(auth).send({ status: 'CANCELLED' });
    expect(res.status).toBe(200);
  });

  it('USER cannot cancel once IN_PROGRESS', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await createRequestAs(user.auth);
    await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });
    const res = await api().delete(`/api/requests/${req.id}`).set(user.auth);
    expect(res.status).toBe(403);
  });

  it('USER cannot move their own request to IN_PROGRESS', async () => {
    const { auth } = await createUserAndLogin();
    const req = await createRequestAs(auth);
    const res = await api().patch(`/api/requests/${req.id}/status`).set(auth).send({ status: 'IN_PROGRESS' });
    expect(res.status).toBe(403);
  });

  it("USER cannot cancel someone else's request", async () => {
    const alice = await createUserAndLogin();
    const bob = await createUserAndLogin();
    const req = await createRequestAs(bob.auth);
    const res = await api().delete(`/api/requests/${req.id}`).set(alice.auth);
    expect(res.status).toBe(404);
  });

  it('rejects an unknown status value with 400', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    const user = await createUserAndLogin();
    const req = await createRequestAs(user.auth);
    const res = await api().patch(`/api/requests/${req.id}/status`).set(admin.auth).send({ status: 'DONE' });
    expect(res.status).toBe(400);
  });
});

describe('Admin search, filter, sort and pagination', () => {
  it('filters, searches, sorts and paginates', async () => {
    const user = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    await createRequestAs(user.auth, { title: 'Email not syncing', category: 'TECHNICAL', priority: 'LOW' });
    await createRequestAs(user.auth, { title: 'Refund for invoice', category: 'BILLING', priority: 'URGENT' });
    await createRequestAs(user.auth, { title: 'Change account email', category: 'ACCOUNT', priority: 'MEDIUM' });
    const toProgress = await createRequestAs(user.auth, { title: 'Server down', category: 'TECHNICAL', priority: 'HIGH' });
    await api().patch(`/api/requests/${toProgress.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });

    // search (case-insensitive, title or description)
    const search = await api().get('/api/requests?search=EMAIL').set(admin.auth);
    expect(search.body.meta.total).toBe(2);

    // filter by status + category
    const filtered = await api().get('/api/requests?status=PENDING&category=TECHNICAL').set(admin.auth);
    expect(filtered.body.data.map((r: { title: string }) => r.title)).toEqual(['Email not syncing']);

    // sort by priority desc
    const sorted = await api().get('/api/requests?sortBy=priority&order=desc').set(admin.auth);
    expect(sorted.body.data.map((r: { priority: string }) => r.priority)).toEqual(['URGENT', 'HIGH', 'MEDIUM', 'LOW']);

    // pagination metadata
    const page2 = await api().get('/api/requests?page=2&limit=3&sortBy=title&order=asc').set(admin.auth);
    expect(page2.body.meta).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2, hasNextPage: false, hasPrevPage: true });
    expect(page2.body.data).toHaveLength(1);
  });

  it('rejects invalid query parameters', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    const res = await api().get('/api/requests?sortBy=password&page=0').set(admin.auth);
    expect(res.status).toBe(400);
  });

  it('stats count requests per status for the caller', async () => {
    const user = await createUserAndLogin();
    const other = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const r1 = await createRequestAs(user.auth);
    await createRequestAs(user.auth);
    await createRequestAs(other.auth);
    await api().delete(`/api/requests/${r1.id}`).set(user.auth);

    const mine = await api().get('/api/requests/stats').set(user.auth);
    expect(mine.body.data.total).toBe(2);
    expect(mine.body.data.byStatus).toEqual({ PENDING: 1, IN_PROGRESS: 0, RESOLVED: 0, CANCELLED: 1 });
    expect(mine.body.data.byCategory.TECHNICAL).toBe(2);
    expect(mine.body.data.byPriority).toEqual({ LOW: 0, MEDIUM: 0, HIGH: 2, URGENT: 0 });

    const all = await api().get('/api/requests/stats').set(admin.auth);
    expect(all.body.data.total).toBe(3);
  });
});

describe('Edit keeps untouched fields', () => {
  it('editing only the title does not reset priority', async () => {
    const { auth } = await createUserAndLogin();
    const req = await createRequestAs(auth, { priority: 'URGENT' });
    const res = await api().patch(`/api/requests/${req.id}`).set(auth).send({ title: 'New title only' });
    expect(res.body.data.priority).toBe('URGENT');
  });
});
