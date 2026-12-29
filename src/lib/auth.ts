import crypto from 'crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import type { User } from '@/types/domain';
import { DEMO_USERS } from './constants';
import { ForbiddenError, UnauthorizedError } from './errors';

export const SESSION_COOKIE_NAME = 'edmo360_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    'edmo360-connected-university-dev-secret-change-in-prod'
  );
}

interface SessionPayload {
  uid: string;
  iat: number;
  exp: number;
}

export function signSessionToken(user: User): string {
  const payload: SessionPayload = {
    uid: user.id,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): User | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return DEMO_USERS.find((u) => u.id === payload.uid) ?? null;
  } catch {
    return null;
  }
}

export function findDemoUserByEmail(email: string): User | undefined {
  return DEMO_USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export function findDemoUserById(id: string): User | undefined {
  return DEMO_USERS.find((u) => u.id === id);
}

function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (process.env.COOKIE_SECURE === 'true') return true;
  return Boolean(process.env.VERCEL);
}

export function getSessionCookieConfig(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function getClearSessionCookieConfig() {
  return {
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookie(),
    path: '/',
    maxAge: 0,
  };
}

export function getSessionUserFromRequest(req: NextRequest): User | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getSessionUserServer(): Promise<User | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function requireAuth(req: NextRequest): User {
  const user = getSessionUserFromRequest(req);
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

/**
 * Strictly enforces Marketing-only RBAC on every planner API route.
 * - Unauthenticated -> 401 Unauthorized
 * - Admissions Advisor -> 403 Forbidden
 */
export function requireMarketingUser(req: NextRequest): User {
  const user = requireAuth(req);
  if (user.role !== 'MARKETING') {
    throw new ForbiddenError();
  }
  return user;
}
