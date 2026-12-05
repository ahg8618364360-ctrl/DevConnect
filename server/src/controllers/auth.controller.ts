import { randomBytes } from 'node:crypto';
import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import { env, isGithubOAuthConfigured } from '../config/env.js';
import {
  authenticateWithGithubCode,
  getCurrentUser,
  loginUser,
  registerUser,
} from '../services/auth.service.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
  signOAuthStateCookieValue,
  verifyOAuthState,
} from '../utils/auth.js';
import { AppError } from '../utils/errors.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const OAUTH_STATE_COOKIE = 'devconnect_oauth_state';
const TEN_MINUTES_MS = 10 * 60 * 1000;

function oauthStateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.COOKIE_SECURE,
    path: '/',
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body);
  const user = await registerUser(input);
  const token = signAuthToken({ sub: user.id, email: user.email, username: user.username });
  setAuthCookie(res, token);

  res.status(201).json(createApiResponse({ user }, 'Account registered successfully'));
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const user = await loginUser(input);
  const token = signAuthToken(
    { sub: user.id, email: user.email, username: user.username },
    input.rememberMe ? undefined : '1d',
  );
  setAuthCookie(res, token, input.rememberMe);

  res.status(200).json(createApiResponse({ user }, 'Logged in successfully'));
}

export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(200).json(createApiResponse({}, 'Logged out successfully'));
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const user = await getCurrentUser(req.user.id);
  res.status(200).json(createApiResponse({ user }, 'Authenticated user retrieved'));
}

export function githubAuth(_req: Request, res: Response): void {
  if (!isGithubOAuthConfigured()) {
    throw new AppError(
      503,
      'OAUTH_NOT_CONFIGURED',
      'GitHub OAuth is not configured. Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and GITHUB_CALLBACK_URL in server/.env.',
    );
  }

  const state = randomBytes(24).toString('hex');
  const signedState = signOAuthStateCookieValue(state);

  res.cookie(OAUTH_STATE_COOKIE, signedState, {
    ...oauthStateCookieOptions(),
    maxAge: TEN_MINUTES_MS,
  });

  const authorizeUrl = new URL('https://github.com/login/oauth/authorize');
  authorizeUrl.searchParams.set('client_id', env.GITHUB_CLIENT_ID!);
  authorizeUrl.searchParams.set('redirect_uri', env.GITHUB_CALLBACK_URL);
  authorizeUrl.searchParams.set('scope', 'read:user user:email');
  authorizeUrl.searchParams.set('state', state);

  res.redirect(authorizeUrl.toString());
}

export async function githubCallback(req: Request, res: Response): Promise<void> {
  if (!isGithubOAuthConfigured()) {
    throw new AppError(
      503,
      'OAUTH_NOT_CONFIGURED',
      'GitHub OAuth is not configured. Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and GITHUB_CALLBACK_URL in server/.env.',
    );
  }

  const rawCookieState =
    typeof req.cookies?.[OAUTH_STATE_COOKIE] === 'string' ? req.cookies[OAUTH_STATE_COOKIE] : '';
  res.clearCookie(OAUTH_STATE_COOKIE, oauthStateCookieOptions());

  if (typeof req.query.error === 'string' && req.query.error.length > 0) {
    throw new AppError(401, 'OAUTH_ACCESS_DENIED', 'GitHub authentication was cancelled or denied');
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  if (!code || !verifyOAuthState(rawCookieState, state)) {
    throw new AppError(400, 'INVALID_OAUTH_STATE', 'Invalid or expired GitHub OAuth state');
  }

  const user = await authenticateWithGithubCode(code);
  const token = signAuthToken({ sub: user.id, email: user.email, username: user.username });
  setAuthCookie(res, token);

  res.redirect(env.CLIENT_URL);
}
