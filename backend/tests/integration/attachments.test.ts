import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { Role } from '@prisma/client';
import { api, createUserAndLogin, prisma, resetDb, validRequestBody } from '../helpers';
import { storedPath } from '../../src/modules/attachments/upload';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const pdf = Buffer.from('%PDF-1.4\n% test file\n');

async function setup() {
  const owner = await createUserAndLogin();
  const res = await api().post('/api/requests').set(owner.auth).send(validRequestBody);
  return { owner, requestId: res.body.data.id as string };
}

const upload = (auth: Record<string, string>, requestId: string, content = pdf, name = 'error-log.pdf', type = 'application/pdf') =>
  api().post(`/api/requests/${requestId}/attachments`).set(auth).attach('file', content, { filename: name, contentType: type });

describe('Attachments', () => {
  it('owner uploads a file, sees it in details and can download it', async () => {
    const { owner, requestId } = await setup();

    const up = await upload(owner.auth, requestId);
    expect(up.status).toBe(201);
    expect(up.body.data).toMatchObject({ originalName: 'error-log.pdf', mimeType: 'application/pdf', size: pdf.length });

    const detail = await api().get(`/api/requests/${requestId}`).set(owner.auth);
    expect(detail.body.data.attachments).toHaveLength(1);

    const dl = await api().get(`/api/requests/${requestId}/attachments/${up.body.data.id}`).set(owner.auth).buffer(true);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-disposition']).toContain('attachment');
    expect(Buffer.from(dl.body).equals(pdf)).toBe(true);
  });

  it('rejects disallowed file types with 400', async () => {
    const { owner, requestId } = await setup();
    const res = await upload(owner.auth, requestId, Buffer.from('MZ'), 'virus.exe', 'application/x-msdownload');
    expect(res.status).toBe(400);
  });

  it('rejects files over the size limit with 413', async () => {
    const { owner, requestId } = await setup();
    const big = Buffer.alloc(1024 * 1024 + 10, 'a'); // limit is 1 MB in tests
    const res = await upload(owner.auth, requestId, big, 'big.txt', 'text/plain');
    expect(res.status).toBe(413);
  });

  it('returns 400 when no file is sent', async () => {
    const { owner, requestId } = await setup();
    const res = await api().post(`/api/requests/${requestId}/attachments`).set(owner.auth);
    expect(res.status).toBe(400);
  });

  it("another user cannot upload to or download from someone else's request", async () => {
    const { owner, requestId } = await setup();
    const up = await upload(owner.auth, requestId);
    const stranger = await createUserAndLogin();
    expect((await upload(stranger.auth, requestId)).status).toBe(404);
    expect((await api().get(`/api/requests/${requestId}/attachments/${up.body.data.id}`).set(stranger.auth)).status).toBe(404);
  });

  it('cannot add attachments once the request is closed', async () => {
    const { owner, requestId } = await setup();
    await api().delete(`/api/requests/${requestId}`).set(owner.auth); // cancel
    const res = await upload(owner.auth, requestId);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('REQUEST_CLOSED');
  });

  it('limits attachments per request', async () => {
    const { owner, requestId } = await setup();
    for (let i = 0; i < 5; i++) expect((await upload(owner.auth, requestId)).status).toBe(201);
    expect((await upload(owner.auth, requestId)).status).toBe(409);
  });

  it('uploader can delete their file and it is removed from disk; admin can delete any', async () => {
    const { owner, requestId } = await setup();
    const a = await upload(owner.auth, requestId);
    const stored = await prisma.attachment.findUniqueOrThrow({ where: { id: a.body.data.id } });
    expect(fs.existsSync(storedPath(stored.storedName))).toBe(true);

    const del = await api().delete(`/api/requests/${requestId}/attachments/${a.body.data.id}`).set(owner.auth);
    expect(del.status).toBe(204);
    expect(await prisma.attachment.count()).toBe(0);
    await new Promise((r) => setTimeout(r, 50));
    expect(fs.existsSync(storedPath(stored.storedName))).toBe(false);

    const admin = await createUserAndLogin(Role.ADMIN);
    const b = await upload(owner.auth, requestId);
    expect((await api().delete(`/api/requests/${requestId}/attachments/${b.body.data.id}`).set(admin.auth)).status).toBe(204);
  });
});
