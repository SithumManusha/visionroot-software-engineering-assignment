import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/AppError';
import { hashPassword, verifyPassword } from '../../utils/password';
import { signAccessToken } from '../../utils/jwt';
import { publicUserSelect } from '../users/user.select';
import type { LoginInput, RegisterInput } from './auth.schemas';

export async function register(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw AppError.conflict('An account with this email already exists', 'EMAIL_TAKEN');

  // Public registration always creates a normal USER. Admins are seeded / promoted by an admin.
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: await hashPassword(input.password) },
    select: publicUserSelect,
  });

  return { user, token: signAccessToken(user.id, user.role) };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Same message for "no such email" and "wrong password" so attackers can't discover emails.
  const ok = user ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!user || !ok) throw AppError.unauthorized('Invalid email or password');
  if (!user.isActive) throw AppError.forbidden('This account has been disabled');

  const { passwordHash: _ignored, ...publicUser } = user;
  return { user: publicUser, token: signAccessToken(user.id, user.role) };
}

/** Logout = put the token's id on a deny-list until the token would have expired anyway. */
export async function logout(jti: string, exp: number) {
  await prisma.revokedToken.upsert({
    where: { jti },
    update: {},
    create: { jti, expiresAt: new Date(exp * 1000) },
  });
  // Housekeeping: drop deny-list rows for tokens that have already expired.
  await prisma.revokedToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw AppError.notFound('User');
  return user;
}
