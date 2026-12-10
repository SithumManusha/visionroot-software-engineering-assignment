import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';
import { api, createUserAndLogin, prisma, resetDb, validRequestBody } from '../helpers';
import { clearOutbox, getOutbox } from '../../src/lib/mailer';

beforeEach(async () => {
  await resetDb();
  clearOutbox();
});
afterAll(() => prisma.$disconnect());

describe('Email notifications', () => {
  it('emails the owner when an admin changes the status', async () => {
    const owner = await createUserAndLogin();
    const admin = await createUserAndLogin(Role.ADMIN);
    const req = await api().post('/api/requests').set(owner.auth).send(validRequestBody);

    await api().patch(`/api/requests/${req.body.data.id}/status`).set(admin.auth).send({ status: 'IN_PROGRESS' });

    await vi.waitFor(() => expect(getOutbox()).toHaveLength(1));
    const mail = getOutbox()[0];
    expect(mail.to).toBe(owner.user.email);
    expect(mail.subject).toContain('In progress');
    expect(mail.text).toContain(`/requests/${req.body.data.id}`);
  });

  it('does not email the owner about their own cancellation', async () => {
    const owner = await createUserAndLogin();
    const req = await api().post('/api/requests').set(owner.auth).send(validRequestBody);
    await api().delete(`/api/requests/${req.body.data.id}`).set(owner.auth);
    await new Promise((r) => setTimeout(r, 50));
    expect(getOutbox()).toHaveLength(0);
  });
});
