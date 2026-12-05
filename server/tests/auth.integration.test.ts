import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env, requireJwtSecret } from '../src/config/env.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';
import { registerUser } from '../src/services/auth.service.js';
import { signOAuthStateCookieValue, verifyOAuthState } from '../src/utils/auth.js';

const TEST_EMAIL = 'day3.verify.user@devconnect.local';
const TEST_USERNAME = 'day3_verify_user';
const TEST_EMAIL_2 = 'day3.verify.user2@devconnect.local';
const TEST_USERNAME_2 = 'day3_verify_user2';
const TEST_PASSWORD = 'StrongPassword123!';

async function startTestServer(app: ReturnType<typeof createApp>) {
  return new Promise<{ baseUrl: string; close: () => Promise<void> }>((resolve) => {
    const server = app.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((res, rej) => {
            server.close((err) => (err ? rej(err) : res()));
          }),
      });
    });
  });
}

describe('Day 3 Authentication & Security Integration Suite', () => {
  let baseUrl = '';
  let closeMainServer: () => Promise<void>;
  let authCookie = '';

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for integration tests');
    await prisma.user.deleteMany({
      where: { email: { in: [TEST_EMAIL, TEST_EMAIL_2] } },
    });

    const app = createApp({
      authRateLimits: {
        windowMs: 60_000,
        registerMax: 50,
        loginMax: 50,
        oauthMax: 50,
      },
    });
    const started = await startTestServer(app);
    baseUrl = started.baseUrl;
    closeMainServer = started.close;
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [TEST_EMAIL, TEST_EMAIL_2] } },
      });
    }
    if (closeMainServer) {
      await closeMainServer();
    }
    await disconnectDatabase();
  });

  it('[1] rejects unauthenticated GET /api/auth/me with 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`);
    const body = (await res.json()) as { success: boolean; error?: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
    assert.equal(body.error?.code, 'UNAUTHORIZED');
  });

  it('[2] rejects invalid registration input with 400 VALIDATION_ERROR', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', username: 'x!', email: 'bad-email', password: '123' }),
    });
    const body = (await res.json()) as { error?: { code: string } };
    assert.equal(res.status, 400);
    assert.equal(body.error?.code, 'VALIDATION_ERROR');
  });

  it('[3] rejects duplicate email registration with 409 EMAIL_EXISTS', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dup Email',
        username: 'unique_temp_99',
        email: 'adarsh.demo@devconnect.local',
        password: TEST_PASSWORD,
      }),
    });
    const body = (await res.json()) as { error?: { code: string } };
    assert.equal(res.status, 409);
    assert.equal(body.error?.code, 'EMAIL_EXISTS');
  });

  it('[4] rejects duplicate username registration with 409 USERNAME_EXISTS', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dup User',
        username: 'adarsh_dev',
        email: 'unique.temp.99@devconnect.local',
        password: TEST_PASSWORD,
      }),
    });
    const body = (await res.json()) as { error?: { code: string } };
    assert.equal(res.status, 409);
    assert.equal(body.error?.code, 'USERNAME_EXISTS');
  });

  it('[5] registers a valid user with bcrypt hash, HttpOnly SameSite=Lax cookie, and no passwordHash exposure', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Day3 Verify',
        username: TEST_USERNAME,
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      }),
    });
    const body = (await res.json()) as {
      success: boolean;
      data: { user: Record<string, unknown> };
    };
    const setCookie = res.headers.get('set-cookie') ?? '';

    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.user.email, TEST_EMAIL);
    assert.equal('passwordHash' in body.data.user, false);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Path=\//);

    authCookie = setCookie.split(';')[0];

    const dbUser = await prisma!.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    assert.notEqual(dbUser.passwordHash, TEST_PASSWORD);
    assert.ok(dbUser.passwordHash.startsWith('$2b$'));
  });

  it('[6] authenticates GET /api/auth/me via HTTP-only cookie without exposing passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: authCookie },
    });
    const body = (await res.json()) as {
      success: boolean;
      data: { user: Record<string, unknown> };
    };
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.user.username, TEST_USERNAME);
    assert.equal('passwordHash' in body.data.user, false);
  });

  it('[7] logs out, clears auth cookie, and rejects subsequent /api/auth/me', async () => {
    const res = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: authCookie },
    });
    const body = (await res.json()) as { success: boolean };
    const setCookie = res.headers.get('set-cookie') ?? '';

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.match(setCookie, new RegExp(`${env.AUTH_COOKIE_NAME}=;`));
    assert.match(setCookie, /Expires=Thu, 01 Jan 1970/);

    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meAfterLogout.status, 401);
  });

  it('[8] rejects login with invalid password (401 INVALID_CREDENTIALS)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: 'WrongPassword!' }),
    });
    const body = (await res.json()) as { error?: { code: string } };
    assert.equal(res.status, 401);
    assert.equal(body.error?.code, 'INVALID_CREDENTIALS');
  });

  it('[9] logs in with valid credentials, sets cookie, and authenticates /api/auth/me', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    });
    const body = (await res.json()) as {
      success: boolean;
      data: { user: Record<string, unknown> };
    };
    const setCookie = res.headers.get('set-cookie') ?? '';
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal('passwordHash' in body.data.user, false);

    const loginCookie = setCookie.split(';')[0];
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: loginCookie },
    });
    assert.equal(meRes.status, 200);
  });

  it('[10] rejects malformed, expired, wrong-issuer, and wrong-audience JWT tokens', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${env.AUTH_COOKIE_NAME}=not.a.valid.jwt` },
    });
    const invalidBody = (await invalidRes.json()) as { error?: { code: string } };
    assert.equal(invalidRes.status, 401);
    assert.equal(invalidBody.error?.code, 'INVALID_TOKEN');

    const secret = requireJwtSecret();
    const expiredToken = jwt.sign(
      { sub: '00000000-0000-0000-0000-000000000000', email: TEST_EMAIL, username: TEST_USERNAME },
      secret,
      { algorithm: 'HS256', issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, expiresIn: -10 },
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${env.AUTH_COOKIE_NAME}=${expiredToken}` },
    });
    const expiredBody = (await expiredRes.json()) as { error?: { code: string } };
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredBody.error?.code, 'TOKEN_EXPIRED');

    const wrongIssuerToken = jwt.sign(
      { sub: '00000000-0000-0000-0000-000000000000', email: TEST_EMAIL, username: TEST_USERNAME },
      secret,
      {
        algorithm: 'HS256',
        issuer: 'untrusted-issuer',
        audience: env.JWT_AUDIENCE,
        expiresIn: '1h',
      },
    );
    const wrongIssuerRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${env.AUTH_COOKIE_NAME}=${wrongIssuerToken}` },
    });
    assert.equal(wrongIssuerRes.status, 401);

    const wrongAudienceToken = jwt.sign(
      { sub: '00000000-0000-0000-0000-000000000000', email: TEST_EMAIL, username: TEST_USERNAME },
      secret,
      { algorithm: 'HS256', issuer: env.JWT_ISSUER, audience: 'other-client', expiresIn: '1h' },
    );
    const wrongAudienceRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `${env.AUTH_COOKIE_NAME}=${wrongAudienceToken}` },
    });
    assert.equal(wrongAudienceRes.status, 401);
  });

  it('[11] honestly reports 503 OAUTH_NOT_CONFIGURED on GitHub OAuth endpoints without credentials', async () => {
    const ghRes = await fetch(`${baseUrl}/api/auth/github`, { redirect: 'manual' });
    const ghBody = (await ghRes.json()) as { error?: { code: string } };
    assert.equal(ghRes.status, 503);
    assert.equal(ghBody.error?.code, 'OAUTH_NOT_CONFIGURED');

    const cbRes = await fetch(`${baseUrl}/api/auth/github/callback?code=abc&state=xyz`, {
      redirect: 'manual',
    });
    const cbBody = (await cbRes.json()) as { error?: { code: string } };
    assert.equal(cbRes.status, 503);
    assert.equal(cbBody.error?.code, 'OAUTH_NOT_CONFIGURED');
  });

  it('[12] validates signed OAuth state cookies in constant time and rejects tampering', () => {
    const state = 'random_oauth_state_token_123456';
    const signedCookie = signOAuthStateCookieValue(state);

    assert.equal(verifyOAuthState(signedCookie, state), true);
    assert.equal(verifyOAuthState(signedCookie, 'different_state_token_123456'), false);
    assert.equal(verifyOAuthState(`${state}.tampered_signature`, state), false);
    assert.equal(verifyOAuthState('', state), false);
    assert.equal(verifyOAuthState(signedCookie, ''), false);
  });

  it('[13] rejects state-changing requests with untrusted Origin or Referer headers (403 INVALID_ORIGIN)', async () => {
    const badOriginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    });
    const badOriginBody = (await badOriginRes.json()) as { error?: { code: string } };
    assert.equal(badOriginRes.status, 403);
    assert.equal(badOriginBody.error?.code, 'INVALID_ORIGIN');

    const badRefererRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Referer: 'https://evil-attacker.example/csrf.html',
      },
    });
    const badRefererBody = (await badRefererRes.json()) as { error?: { code: string } };
    assert.equal(badRefererRes.status, 403);
    assert.equal(badRefererBody.error?.code, 'INVALID_ORIGIN');

    const allowedOriginRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Origin: env.CLIENT_URL },
    });
    assert.equal(allowedOriginRes.status, 200);
  });

  it('[14] handles concurrent registration race conditions cleanly via database uniqueness', async () => {
    const results = await Promise.allSettled([
      registerUser({
        name: 'Race User 1',
        username: TEST_USERNAME_2,
        email: TEST_EMAIL_2,
        password: TEST_PASSWORD,
      }),
      registerUser({
        name: 'Race User 2',
        username: TEST_USERNAME_2,
        email: TEST_EMAIL_2,
        password: TEST_PASSWORD,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
  });

  it('[15] enforces rate limiting on login and registration endpoints with HTTP 429', async () => {
    const limitedApp = createApp({
      authRateLimits: {
        windowMs: 60_000,
        registerMax: 2,
        loginMax: 3,
        oauthMax: 2,
      },
    });
    const limitedServer = await startTestServer(limitedApp);

    try {
      for (let i = 0; i < 3; i += 1) {
        const res = await fetch(`${limitedServer.baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: TEST_EMAIL, password: 'WrongPassword!' }),
        });
        assert.equal(res.status, 401);
      }

      const rateLimitedLogin = await fetch(`${limitedServer.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: TEST_EMAIL, password: 'WrongPassword!' }),
      });
      const loginLimitBody = (await rateLimitedLogin.json()) as { error?: { code: string } };
      assert.equal(rateLimitedLogin.status, 429);
      assert.equal(loginLimitBody.error?.code, 'RATE_LIMIT_EXCEEDED');

      for (let i = 0; i < 2; i += 1) {
        const res = await fetch(`${limitedServer.baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'A', username: 'x!', email: 'bad', password: '123' }),
        });
        assert.equal(res.status, 400);
      }

      const rateLimitedRegister = await fetch(`${limitedServer.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'A', username: 'x!', email: 'bad', password: '123' }),
      });
      const regLimitBody = (await rateLimitedRegister.json()) as { error?: { code: string } };
      assert.equal(rateLimitedRegister.status, 429);
      assert.equal(regLimitBody.error?.code, 'RATE_LIMIT_EXCEEDED');
    } finally {
      await limitedServer.close();
    }
  });

  it('[16] supports rememberMe persistent cookie (7d) and session cookie (no Max-Age)', async () => {
    const persistentRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, rememberMe: true }),
    });
    assert.equal(persistentRes.status, 200);
    const persistentSetCookie = persistentRes.headers.get('set-cookie') ?? '';
    assert.match(persistentSetCookie, /Max-Age=604800/);
    assert.match(persistentSetCookie, /Expires=/);
    const persistentToken = persistentSetCookie.split(';')[0].split('=')[1];
    const persistentDecoded = jwt.decode(persistentToken) as { iat: number; exp: number };
    assert.equal(persistentDecoded.exp - persistentDecoded.iat, 7 * 86400);

    const sessionRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, rememberMe: false }),
    });
    assert.equal(sessionRes.status, 200);
    const sessionSetCookie = sessionRes.headers.get('set-cookie') ?? '';
    assert.equal(/Max-Age=/i.test(sessionSetCookie), false);
    assert.equal(/Expires=/i.test(sessionSetCookie), false);
    const sessionCookiePair = sessionSetCookie.split(';')[0];
    const sessionToken = sessionCookiePair.split('=')[1];
    const sessionDecoded = jwt.decode(sessionToken) as { iat: number; exp: number };
    assert.equal(sessionDecoded.exp - sessionDecoded.iat, 86400);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: sessionCookiePair },
    });
    assert.equal(meRes.status, 200);
  });

  it('[17] returns HTTP 200 and connected database on GET /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = (await res.json()) as {
      success: boolean;
      data: { status: string; database: { status: string } };
    };
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.database.status, 'connected');
  });
});
