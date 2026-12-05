import { randomBytes } from 'node:crypto';
import type { AuthUser } from '@devconnect/shared';
import { env, isGithubOAuthConfigured } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { getPrismaClient } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../utils/auth.js';
import { AppError } from '../utils/errors.js';
import type { ValidatedLoginInput, ValidatedRegisterInput } from '../validators/auth.validator.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatar: true,
  bio: true,
  location: true,
  githubUrl: true,
  linkedinUrl: true,
  portfolioUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface SelectedUserRow {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function toAuthUser(row: SelectedUserRow): AuthUser {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    avatar: row.avatar,
    bio: row.bio,
    location: row.location,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function requireDatabase() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured');
  }
  return prisma;
}

function isUniqueViolation(error: unknown): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function registerUser(input: ValidatedRegisterInput): Promise<AuthUser> {
  const prisma = requireDatabase();

  const existingByEmail = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingByEmail) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const existingByUsername = await prisma.user.findFirst({
    where: { username: { equals: input.username, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existingByUsername) {
    throw new AppError(409, 'USERNAME_EXISTS', 'This username is already taken');
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const created = await prisma.user.create({
      data: {
        name: input.name,
        username: input.username,
        email: input.email,
        passwordHash,
      },
      select: USER_PUBLIC_SELECT,
    });
    return toAuthUser(created);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const [emailTaken, usernameTaken] = await Promise.all([
        prisma.user.findFirst({
          where: { email: { equals: input.email, mode: 'insensitive' } },
          select: { id: true },
        }),
        prisma.user.findFirst({
          where: { username: { equals: input.username, mode: 'insensitive' } },
          select: { id: true },
        }),
      ]);
      if (emailTaken) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
      }
      if (usernameTaken) {
        throw new AppError(409, 'USERNAME_EXISTS', 'This username is already taken');
      }
    }
    throw error;
  }
}

export async function loginUser(input: ValidatedLoginInput): Promise<AuthUser> {
  const prisma = requireDatabase();

  const user = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: {
      ...USER_PUBLIC_SELECT,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const { passwordHash: _omitted, ...publicUser } = user;
  void _omitted;
  return toAuthUser(publicUser);
}

export async function getCurrentUser(userId: string): Promise<AuthUser> {
  const prisma = requireDatabase();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user not found');
  }

  return toAuthUser(user);
}

interface GithubApiUser {
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  html_url: string | null;
}

interface GithubApiEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

async function resolveUniqueUsername(baseLogin: string): Promise<string> {
  const prisma = requireDatabase();
  const sanitized = baseLogin
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const base = sanitized.length >= 3 ? sanitized : 'dev_user';

  let candidate = base;
  let suffix = 1;
  while (
    await prisma.user.findFirst({
      where: { username: { equals: candidate, mode: 'insensitive' } },
      select: { id: true },
    })
  ) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function authenticateWithGithubCode(code: string): Promise<AuthUser> {
  if (!isGithubOAuthConfigured()) {
    throw new AppError(
      503,
      'OAUTH_NOT_CONFIGURED',
      'GitHub OAuth is not configured. Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, and GITHUB_CALLBACK_URL.',
    );
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: env.GITHUB_CALLBACK_URL,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!tokenRes.ok) {
    throw new AppError(
      502,
      'OAUTH_EXCHANGE_FAILED',
      'Failed to exchange GitHub authorization code',
    );
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenJson.access_token) {
    throw new AppError(401, 'OAUTH_EXCHANGE_FAILED', 'GitHub did not return an access token');
  }

  const githubHeaders = {
    Authorization: `Bearer ${tokenJson.access_token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'DevConnect-App',
  };

  const [profileRes, emailsRes] = await Promise.all([
    fetch('https://api.github.com/user', {
      headers: githubHeaders,
      signal: AbortSignal.timeout(10_000),
    }),
    fetch('https://api.github.com/user/emails', {
      headers: githubHeaders,
      signal: AbortSignal.timeout(10_000),
    }),
  ]);

  if (!profileRes.ok || !emailsRes.ok) {
    throw new AppError(
      502,
      'OAUTH_PROFILE_FAILED',
      'Failed to retrieve verified GitHub profile information',
    );
  }

  const profile = (await profileRes.json()) as GithubApiUser;
  const emails = (await emailsRes.json()) as GithubApiEmail[];
  const primaryVerified = emails.find((item) => item.primary && item.verified);
  const anyVerified = emails.find((item) => item.verified);
  const verifiedEmail = (primaryVerified?.email ?? anyVerified?.email)?.toLowerCase() ?? null;

  if (!verifiedEmail) {
    throw new AppError(
      400,
      'OAUTH_EMAIL_REQUIRED',
      'A verified email address on your GitHub account is required to sign in.',
    );
  }

  const prisma = requireDatabase();
  const existing = await prisma.user.findFirst({
    where: { email: { equals: verifiedEmail, mode: 'insensitive' } },
    select: USER_PUBLIC_SELECT,
  });

  if (existing) {
    return toAuthUser(existing);
  }

  const generatedPasswordHash = await hashPassword(randomBytes(32).toString('hex'));

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const username = await resolveUniqueUsername(profile.login);
    try {
      const created = await prisma.user.create({
        data: {
          name: profile.name?.trim() || profile.login,
          username,
          email: verifiedEmail,
          passwordHash: generatedPasswordHash,
          avatar: profile.avatar_url,
          bio: profile.bio,
          location: profile.location,
          githubUrl: profile.html_url,
        },
        select: USER_PUBLIC_SELECT,
      });
      return toAuthUser(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        const concurrentUser = await prisma.user.findFirst({
          where: { email: { equals: verifiedEmail, mode: 'insensitive' } },
          select: USER_PUBLIC_SELECT,
        });
        if (concurrentUser) {
          return toAuthUser(concurrentUser);
        }
        continue;
      }
      throw error;
    }
  }

  throw new AppError(
    409,
    'USERNAME_EXISTS',
    'Could not allocate a unique username for GitHub user',
  );
}
