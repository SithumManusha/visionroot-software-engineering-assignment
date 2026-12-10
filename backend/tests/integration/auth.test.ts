import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { api, createUserAndLogin, prisma, resetDb } from '../helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const newUser = { name: 'Nimal Perera', email: 'nimal@test.lk', password: 'Password123' };

describe('POST /api/auth/register', () => {
  it('creates a USER, hashes the password and returns a token', async () => {
    const res = await api().post('/api/auth/register').send(newUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: newUser.email, role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: newUser.email } });
    expect(stored.passwordHash).not.toBe(newUser.password);
    expect(stored.passwordHash.startsWith('$2')).toBe(true); // bcrypt hash
  });

  it('ignores an attempt to self-register as ADMIN', async () => {
    const res = await api().post('/api/auth/register').send({ ...newUser, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');
  });

  it('returns 409 for a duplicate email (case-insensitive)', async () => {
    await api().post('/api/auth/register').send(newUser);
    const res = await api().post('/api/auth/register').send({ ...newUser, email: 'NIMAL@test.lk' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('returns 400 with field details for invalid input', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await api().post('/api/auth/register').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    await api().post('/api/auth/register').send(newUser);
    const res = await api().post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('returns 401 with the same message for wrong password and unknown email', async () => {
    await api().post('/api/auth/register').send(newUser);
    const wrongPw = await api().post('/api/auth/login').send({ email: newUser.email, password: 'WrongPass1' });
    const noUser = await api().post('/api/auth/login').send({ email: 'ghost@test.lk', password: 'WrongPass1' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });

  it('returns 403 for a disabled account', async () => {
    await api().post('/api/auth/register').send(newUser);
    await prisma.user.update({ where: { email: newUser.email }, data: { isActive: false } });
    const res = await api().post('/api/auth/login').send({ email: newUser.email, password: newUser.password });
    expect(res.status).toBe(403);
  });
});

describe('protected routes and logout', () => {
  it('returns 401 without a token', async () => {
    const res = await api().get('/api/requests');
    expect(res.status).toBe(401);
  });

  it('returns 401 with a tampered token', async () => {
    const { token } = await createUserAndLogin();
    const res = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}x`);
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns the current user', async () => {
    const { auth, user } = await createUserAndLogin();
    const res = await api().get('/api/auth/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });

  it('logout revokes the token so it cannot be used again', async () => {
    const { auth } = await createUserAndLogin();
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(200);

    const logout = await api().post('/api/auth/logout').set(auth);
    expect(logout.status).toBe(204);

    const after = await api().get('/api/auth/me').set(auth);
    expect(after.status).toBe(401);
    expect(after.body.error.message).toMatch(/revoked/i);
  });

  it('rejects a deactivated user even with a valid token', async () => {
    const { auth, user } = await createUserAndLogin();
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(401);
  });
});
