import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role; jti: string; tokenExp: number };
    }
  }
}

export {};
