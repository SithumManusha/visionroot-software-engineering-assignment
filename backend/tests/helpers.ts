import request from 'supertest';
import { Role } from '@prisma/client';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/utils/password';

export const app = createApp();
export const api = () => request(app);

/** Empty all tables (children first). */
export async function resetDb() {
  await prisma.attachment.deleteMany();
  await prisma.requestStatusHistory.deleteMany();
  await prisma.serviceRequest.deleteMany();
  await prisma.revokedToken.deleteMany();
  await prisma.user.deleteMany();
}

let counter = 0;

/** Create a user directly in the DB and log them in through the API. Returns user + token. */
export async function createUserAndLogin(role: Role = Role.USER) {
  counter += 1;
  const email = `${role.toLowerCase()}${counter}-${Date.now()}@test.lk`;
  const password = 'Password123';
  const user = await prisma.user.create({
    data: { name: `${role} ${counter}`, email, role, passwordHash: await hashPassword(password) },
  });
  const res = await api().post('/api/auth/login').send({ email, password });
  return { user, token: res.body.token as string, auth: { Authorization: `Bearer ${res.body.token}` } };
}

export const validRequestBody = {
  title: 'Printer not working',
  description: 'The office printer on floor 2 shows a paper jam error all the time.',
  category: 'TECHNICAL',
  priority: 'HIGH',
};

export { prisma };
