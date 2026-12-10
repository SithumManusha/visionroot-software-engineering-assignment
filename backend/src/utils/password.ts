import bcrypt from 'bcryptjs';
import { env } from '../config/env';

// Passwords are never stored in plain text: we store a bcrypt hash (salted).
export const hashPassword = (plain: string) => bcrypt.hash(plain, env.BCRYPT_SALT_ROUNDS);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);
