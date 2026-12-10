import { PrismaClient } from '@prisma/client';

// One shared Prisma client for the whole app (avoids opening many DB pools).
export const prisma = new PrismaClient();
