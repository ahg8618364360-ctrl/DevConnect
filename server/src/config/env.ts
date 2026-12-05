import 'dotenv/config';

function parsePort(rawPort: string | undefined): number {
  const parsed = Number(rawPort ?? '5000');
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}"`);
  }
  return parsed;
}

function parsePositiveInt(rawValue: string | undefined, fallback: number, name: string): number {
  if (!rawValue || rawValue.trim() === '') {
    return fallback;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${name} environment variable: "${rawValue}"`);
  }
  return parsed;
}

function parseAllowedOrigins(rawOrigins: string): string[] {
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}

type SameSiteMode = 'lax' | 'strict' | 'none';

function parseSameSite(rawValue: string | undefined): SameSiteMode {
  const normalized = (rawValue?.trim().toLowerCase() || 'lax') as SameSiteMode;
  if (normalized !== 'lax' && normalized !== 'strict' && normalized !== 'none') {
    throw new Error(`Invalid COOKIE_SAME_SITE environment variable: "${rawValue}"`);
  }
  return normalized;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';
const clientUrl = (process.env.CLIENT_URL ?? 'http://localhost:5173').trim().replace(/\/+$/, '');
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS ?? clientUrl);
const cookieSameSite = parseSameSite(process.env.COOKIE_SAME_SITE);
const cookieSecure =
  isProduction || cookieSameSite === 'none' || process.env.COOKIE_SECURE === 'true';

export const env = {
  PORT: parsePort(process.env.PORT),
  NODE_ENV: nodeEnv,
  isProduction,
  CLIENT_URL: clientUrl,
  ALLOWED_ORIGINS: allowedOrigins,
  DATABASE_URL: process.env.DATABASE_URL?.trim() || undefined,
  JWT_SECRET: process.env.JWT_SECRET?.trim() || undefined,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  JWT_ISSUER: process.env.JWT_ISSUER?.trim() || 'devconnect-api',
  JWT_AUDIENCE: process.env.JWT_AUDIENCE?.trim() || 'devconnect-client',
  AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME?.trim() || 'devconnect_token',
  COOKIE_SAME_SITE: cookieSameSite,
  COOKIE_SECURE: cookieSecure,
  RATE_LIMIT_WINDOW_MS: parsePositiveInt(
    process.env.RATE_LIMIT_WINDOW_MS,
    15 * 60 * 1000,
    'RATE_LIMIT_WINDOW_MS',
  ),
  RATE_LIMIT_LOGIN_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_LOGIN_MAX,
    20,
    'RATE_LIMIT_LOGIN_MAX',
  ),
  RATE_LIMIT_REGISTER_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_REGISTER_MAX,
    10,
    'RATE_LIMIT_REGISTER_MAX',
  ),
  RATE_LIMIT_OAUTH_MAX: parsePositiveInt(
    process.env.RATE_LIMIT_OAUTH_MAX,
    20,
    'RATE_LIMIT_OAUTH_MAX',
  ),
  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID?.trim() || undefined,
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET?.trim() || undefined,
  GITHUB_CALLBACK_URL:
    process.env.GITHUB_CALLBACK_URL?.trim() || 'http://localhost:5000/api/auth/github/callback',
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME?.trim() || undefined,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY?.trim() || undefined,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET?.trim() || undefined,
  CLOUDINARY_FOLDER: process.env.CLOUDINARY_FOLDER?.trim() || 'devconnect/avatars',
} as const;

export function requireJwtSecret(): string {
  if (!env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required for authentication.');
  }
  if (env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long.');
  }
  return env.JWT_SECRET;
}

export function isGithubOAuthConfigured(): boolean {
  return Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.GITHUB_CALLBACK_URL);
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}
