import { createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { CookieOptions, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env, requireJwtSecret } from '../config/env.js';
import { AppError } from './errors.js';

const BCRYPT_SALT_ROUNDS = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface JwtAuthPayload {
  sub: string;
  email: string;
  username: string;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(plainPassword: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, hash);
}

export function signAuthToken(
  payload: JwtAuthPayload,
  expiresIn: jwt.SignOptions['expiresIn'] = env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
): string {
  return jwt.sign(payload, requireJwtSecret(), {
    algorithm: 'HS256',
    expiresIn,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}

export function verifyAuthToken(token: string): JwtAuthPayload {
  try {
    const decoded = jwt.verify(token, requireJwtSecret(), {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.username !== 'string'
    ) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token payload');
    }

    return {
      sub: decoded.sub,
      email: decoded.email,
      username: decoded.username,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired');
    }
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }
}

function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.COOKIE_SAME_SITE,
    secure: env.COOKIE_SECURE,
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string, rememberMe = true): void {
  res.cookie(env.AUTH_COOKIE_NAME, token, {
    ...baseCookieOptions(),
    ...(rememberMe ? { maxAge: SEVEN_DAYS_MS } : {}),
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.AUTH_COOKIE_NAME, baseCookieOptions());
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function signOAuthStateCookieValue(state: string): string {
  const signature = createHmac('sha256', requireJwtSecret()).update(state).digest('hex');
  return `${state}.${signature}`;
}

export function verifyOAuthState(rawCookieValue: string, queryState: string): boolean {
  const dotIndex = rawCookieValue.indexOf('.');
  if (dotIndex <= 0 || !queryState) {
    return false;
  }
  const storedState = rawCookieValue.slice(0, dotIndex);
  const storedSig = rawCookieValue.slice(dotIndex + 1);
  if (!storedState || !storedSig) {
    return false;
  }

  const expectedSig = createHmac('sha256', requireJwtSecret()).update(storedState).digest('hex');
  return safeEqualStrings(storedSig, expectedSig) && safeEqualStrings(storedState, queryState);
}
