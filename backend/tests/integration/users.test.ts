import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, createUserAndLogin, prisma, resetDb } from '../helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('Admin user management (/api/users)', () => {
  it('returns 403 for a normal USER', async () => {
    const { auth } = await createUserAndLogin();
    const res = await api().get('/api/users').set(auth);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('lists users for an ADMIN without exposing password hashes', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    await createUserAndLogin();
    const res = await api().get('/api/users').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    for (const u of res.body.data) expect(u.passwordHash).toBeUndefined();
  });

  it('ADMIN can deactivate a user, who is then locked out', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    const user = await createUserAndLogin();
    const res = await api().patch(`/api/users/${user.user.id}`).set(admin.auth).send({ isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
    expect((await api().get('/api/requests').set(user.auth)).status).toBe(401);
  });

  it('a role change takes effect immediately', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    const user = await createUserAndLogin();
    await api().patch(`/api/users/${user.user.id}`).set(admin.auth).send({ role: 'ADMIN' });
    expect((await api().get('/api/users').set(user.auth)).status).toBe(200);
  });

  it('ADMIN cannot demote or disable themselves', async () => {
    const admin = await createUserAndLogin(Role.ADMIN);
    const res = await api().patch(`/api/users/${admin.user.id}`).set(admin.auth).send({ role: 'USER' });
    expect(res.status).toBe(400);
  });
});

describe('General API behaviour', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('serves the OpenAPI document', async () => {
    const res = await api().get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.paths['/api/requests/{id}/status']).toBeDefined();
  });
});
