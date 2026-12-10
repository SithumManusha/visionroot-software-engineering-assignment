import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/jwt';

/**
 * authenticate: checks the "Authorization: Bearer <token>" header.
 * 1. token must be a valid, unexpired JWT signed with our secret
 * 2. token must not have been logged out (revoked)
 * 3. the user must still exist and be active
 * On success it puts the user on req.user for the next handlers.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(AppError.unauthorized());
  }

  let payload;
  try {
    payload = verifyAccessToken(header.slice('Bearer '.length).trim());
  } catch {
    return next(AppError.unauthorized('Invalid or expired token'));
  }

  const [revoked, user] = await Promise.all([
    prisma.revokedToken.findUnique({ where: { jti: payload.jti } }),
    prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, isActive: true } }),
  ]);

  if (revoked) return next(AppError.unauthorized('Token has been revoked'));
  if (!user || !user.isActive) return next(AppError.unauthorized('Account not found or disabled'));

  // Role is read from the DB (not only the token) so role changes take effect immediately.
  req.user = { id: user.id, role: user.role, jti: payload.jti, tokenExp: payload.exp };
  next();
}

/** authorize: role-based access control. Use after authenticate. */
export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    next();
  };
}
