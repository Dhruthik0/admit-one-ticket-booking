import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import { conflict, unauthorized } from '../errors.js';

export type Role = 'USER' | 'ADMIN';

/** The user shape we expose to clients — never includes the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Claims carried inside our JWTs. */
export interface TokenPayload {
  sub: string;
  role: Role;
}

/** Emails are trimmed and lower-cased so " Alice@X.com" and "alice@x.com" are one account. */
const email = z.string().trim().toLowerCase().pipe(z.email('A valid email is required'));

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes, so longer passwords would not be fully checked.
    .refine((p) => new TextEncoder().encode(p).length <= 72, 'Password must be at most 72 characters'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

const PUBLIC_COLUMNS = 'id, name, email, role';
const BCRYPT_ROUNDS = 10;

export function signToken(user: PublicUser): string {
  const payload: TokenPayload = { sub: user.id, role: user.role };
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as unknown as TokenPayload;
}

/** Creates a regular user. Admins are only ever created by the seed script. */
export async function register(input: z.infer<typeof registerSchema>) {
  const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const { rows } = await pool.query<PublicUser>(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING ${PUBLIC_COLUMNS}`,
      [input.name, input.email, hash],
    );
    const user = rows[0]!;
    return { user, token: signToken(user) };
  } catch (err) {
    if ((err as { code?: string }).code === '23505') throw conflict('Email is already registered');
    throw err;
  }
}

/** Verifies credentials. Unknown email and wrong password give the same error so accounts can't be probed. */
export async function login(input: z.infer<typeof loginSchema>) {
  const { rows } = await pool.query<PublicUser & { password_hash: string }>(
    `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE email = $1`,
    [input.email],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(input.password, row.password_hash))) {
    throw unauthorized('Invalid email or password');
  }
  const { password_hash: _omit, ...user } = row;
  return { user, token: signToken(user) };
}
