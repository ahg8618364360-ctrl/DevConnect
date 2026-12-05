import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const USER_A_EMAIL = 'day4.owner@devconnect.local';
const USER_A_USERNAME = 'day4_owner';
const USER_B_EMAIL = 'day4.other@devconnect.local';
const USER_B_USERNAME = 'day4_other';
const TEST_PASSWORD = 'StrongPassword123!';

// Minimal valid 1x1 PNG bytes (header + IHDR + IDAT + IEND)
const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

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

async function registerAndGetCookie(
  baseUrl: string,
  payload: { name: string; username: string; email: string; password: string },
): Promise<string> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 201);
  const setCookie = res.headers.get('set-cookie') ?? '';
  assert.ok(setCookie.length > 0);
  return setCookie.split(';')[0];
}

describe('Day 4 Profile, Project CRUD & Image Upload Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let unconfiguredUploadUrl = '';
  let closeUnconfiguredServer: () => Promise<void>;
  let cookieA = '';
  let cookieB = '';
  let skillAId = '';
  let projectAId = '';

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 4 tests');
    await prisma.user.deleteMany({
      where: { email: { in: [USER_A_EMAIL, USER_B_EMAIL] } },
    });

    const app = createApp({
      authRateLimits: { windowMs: 60_000, registerMax: 50, loginMax: 50, oauthMax: 50 },
      avatarUploadFn: async (buffer, userId) => {
        assert.ok(buffer.length > 0);
        return `https://res.cloudinary.com/demo/image/upload/v1/devconnect/avatars/avatar_${userId}.webp`;
      },
    });
    const started = await startTestServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;

    const unconfiguredApp = createApp({
      authRateLimits: { windowMs: 60_000, registerMax: 50, loginMax: 50, oauthMax: 50 },
    });
    const startedUnconfigured = await startTestServer(unconfiguredApp);
    unconfiguredUploadUrl = startedUnconfigured.baseUrl;
    closeUnconfiguredServer = startedUnconfigured.close;

    cookieA = await registerAndGetCookie(baseUrl, {
      name: 'Day4 Owner',
      username: USER_A_USERNAME,
      email: USER_A_EMAIL,
      password: TEST_PASSWORD,
    });
    cookieB = await registerAndGetCookie(baseUrl, {
      name: 'Day4 Other',
      username: USER_B_USERNAME,
      email: USER_B_EMAIL,
      password: TEST_PASSWORD,
    });
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [USER_A_EMAIL, USER_B_EMAIL] } },
      });
    }
    if (closeServer) await closeServer();
    if (closeUnconfiguredServer) await closeUnconfiguredServer();
    await disconnectDatabase();
  });

  it('[1] rejects unauthenticated requests to private profile and project endpoints (401)', async () => {
    const checks = [
      fetch(`${baseUrl}/api/profiles/me`),
      fetch(`${baseUrl}/api/profiles/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'No Auth' }),
      }),
      fetch(`${baseUrl}/api/profiles/me/avatar`, { method: 'POST' }),
      fetch(`${baseUrl}/api/profiles/me/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Rust' }),
      }),
      fetch(`${baseUrl}/api/projects/me`),
      fetch(`${baseUrl}/api/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Test',
          description: 'A long enough description',
          techStack: ['TS'],
        }),
      }),
    ];

    const responses = await Promise.all(checks);
    for (const res of responses) {
      assert.equal(res.status, 401);
    }
  });

  it('[2] retrieves own profile and updates profile details & validated URLs', async () => {
    const meRes = await fetch(`${baseUrl}/api/profiles/me`, {
      headers: { Cookie: cookieA },
    });
    const meBody = (await meRes.json()) as {
      success: boolean;
      data: { profile: Record<string, unknown> };
    };
    assert.equal(meRes.status, 200);
    assert.equal(meBody.data.profile.email, USER_A_EMAIL);
    assert.equal('passwordHash' in meBody.data.profile, false);

    const invalidUrlRes = await fetch(`${baseUrl}/api/profiles/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ githubUrl: 'javascript:alert(1)' }),
    });
    assert.equal(invalidUrlRes.status, 400);

    const updateRes = await fetch(`${baseUrl}/api/profiles/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        name: 'Day4 Updated Owner',
        bio: 'Building full-stack systems with TypeScript & PostgreSQL.',
        location: 'Bengaluru, India',
        githubUrl: 'https://github.com/day4-owner',
        linkedinUrl: 'https://linkedin.com/in/day4-owner',
        portfolioUrl: 'https://day4-owner.example.dev',
      }),
    });
    const updateBody = (await updateRes.json()) as {
      success: boolean;
      data: { profile: Record<string, unknown> };
    };
    assert.equal(updateRes.status, 200);
    assert.equal(updateBody.data.profile.name, 'Day4 Updated Owner');
    assert.equal(updateBody.data.profile.location, 'Bengaluru, India');
    assert.equal(updateBody.data.profile.githubUrl, 'https://github.com/day4-owner');
  });

  it('[3] retrieves another developer public profile without exposing email or passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/profiles/adarsh_dev`);
    const body = (await res.json()) as {
      success: boolean;
      data: { profile: Record<string, unknown> & { skills: unknown[]; projects: unknown[] } };
    };
    assert.equal(res.status, 200);
    assert.equal(body.data.profile.username, 'adarsh_dev');
    assert.equal('email' in body.data.profile, false);
    assert.equal('passwordHash' in body.data.profile, false);
    assert.ok(Array.isArray(body.data.profile.skills));
    assert.ok(Array.isArray(body.data.profile.projects));

    const notFound = await fetch(`${baseUrl}/api/profiles/nonexistent_dev_999`);
    assert.equal(notFound.status, 404);
  });

  it('[4] adds, edits, enforces ownership on, and removes skills', async () => {
    const addRes = await fetch(`${baseUrl}/api/profiles/me/skills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'TypeScript' }),
    });
    const addBody = (await addRes.json()) as {
      success: boolean;
      data: { skill: { id: string; name: string; endorsementCount: number } };
    };
    assert.equal(addRes.status, 201);
    assert.equal(addBody.data.skill.name, 'TypeScript');
    assert.equal(addBody.data.skill.endorsementCount, 0);
    skillAId = addBody.data.skill.id;

    const dupRes = await fetch(`${baseUrl}/api/profiles/me/skills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'typescript' }),
    });
    assert.equal(dupRes.status, 409);

    const forbiddenEdit = await fetch(`${baseUrl}/api/profiles/me/skills/${skillAId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ name: 'Hacked' }),
    });
    assert.equal(forbiddenEdit.status, 403);

    const editRes = await fetch(`${baseUrl}/api/profiles/me/skills/${skillAId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ name: 'Node.js' }),
    });
    const editBody = (await editRes.json()) as { data: { skill: { name: string } } };
    assert.equal(editRes.status, 200);
    assert.equal(editBody.data.skill.name, 'Node.js');

    const forbiddenDelete = await fetch(`${baseUrl}/api/profiles/me/skills/${skillAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    });
    assert.equal(forbiddenDelete.status, 403);

    const deleteRes = await fetch(`${baseUrl}/api/profiles/me/skills/${skillAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    assert.equal(deleteRes.status, 200);

    const missingDelete = await fetch(`${baseUrl}/api/profiles/me/skills/${skillAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    assert.equal(missingDelete.status, 404);
  });

  it('[5] creates, lists, retrieves, updates, enforces ownership on, and deletes projects', async () => {
    const badUrlProject = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Bad URL Project',
        description: 'Should fail because liveUrl uses an invalid scheme.',
        techStack: ['Node.js'],
        liveUrl: 'ftp://invalid.example.com',
      }),
    });
    assert.equal(badUrlProject.status, 400);

    const createRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'DevConnect API Gateway',
        description: 'Modular TypeScript REST service with PostgreSQL and Prisma.',
        techStack: ['TypeScript', 'Express', 'typescript', 'Prisma'],
        githubUrl: 'https://github.com/day4-owner/api-gateway',
        liveUrl: 'https://gateway.example.dev',
      }),
    });
    const createBody = (await createRes.json()) as {
      success: boolean;
      data: { project: { id: string; title: string; techStack: string[] } };
    };
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.project.title, 'DevConnect API Gateway');
    assert.deepEqual(createBody.data.project.techStack, ['TypeScript', 'Express', 'Prisma']);
    projectAId = createBody.data.project.id;

    const myProjectsRes = await fetch(`${baseUrl}/api/projects/me`, {
      headers: { Cookie: cookieA },
    });
    const myProjectsBody = (await myProjectsRes.json()) as {
      data: { projects: Array<{ id: string }> };
    };
    assert.equal(myProjectsRes.status, 200);
    assert.ok(myProjectsBody.data.projects.some((p) => p.id === projectAId));

    const byIdRes = await fetch(`${baseUrl}/api/projects/${projectAId}`);
    assert.equal(byIdRes.status, 200);

    const byUserRes = await fetch(`${baseUrl}/api/projects/user/${USER_A_USERNAME}`);
    const byUserBody = (await byUserRes.json()) as {
      data: { projects: Array<{ id: string }> };
    };
    assert.equal(byUserRes.status, 200);
    assert.ok(byUserBody.data.projects.some((p) => p.id === projectAId));

    const forbiddenUpdate = await fetch(`${baseUrl}/api/projects/${projectAId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ title: 'Unauthorized Edit' }),
    });
    assert.equal(forbiddenUpdate.status, 403);

    const updateRes = await fetch(`${baseUrl}/api/projects/${projectAId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'DevConnect API Gateway v2', liveUrl: '' }),
    });
    const updateBody = (await updateRes.json()) as {
      data: { project: { title: string; liveUrl: string | null } };
    };
    assert.equal(updateRes.status, 200);
    assert.equal(updateBody.data.project.title, 'DevConnect API Gateway v2');
    assert.equal(updateBody.data.project.liveUrl, null);

    const forbiddenDelete = await fetch(`${baseUrl}/api/projects/${projectAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    });
    assert.equal(forbiddenDelete.status, 403);

    const deleteRes = await fetch(`${baseUrl}/api/projects/${projectAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await fetch(`${baseUrl}/api/projects/${projectAId}`);
    assert.equal(afterDeleteRes.status, 404);
  });

  it('[6] validates avatar image type, magic bytes, 2 MB limit, Cloudinary config, and persists avatar URL', async () => {
    // Missing file -> 400
    const missingRes = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: new FormData(),
    });
    assert.equal(missingRes.status, 400);

    // Invalid MIME type -> 400
    const badMimeForm = new FormData();
    badMimeForm.append('avatar', new Blob(['hello world'], { type: 'text/plain' }), 'notes.txt');
    const badMimeRes = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: badMimeForm,
    });
    assert.equal(badMimeRes.status, 400);

    // Spoofed MIME type (image/png header with invalid magic bytes) -> 400
    const spoofedForm = new FormData();
    spoofedForm.append(
      'avatar',
      new Blob([Buffer.from('not-actually-a-png-file-contents')], { type: 'image/png' }),
      'fake.png',
    );
    const spoofedRes = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: spoofedForm,
    });
    assert.equal(spoofedRes.status, 400);

    // Exceeds 2 MB limit -> 400 FILE_TOO_LARGE
    const oversizedBuffer = Buffer.concat([VALID_PNG_BYTES, Buffer.alloc(2 * 1024 * 1024)]);
    const bigForm = new FormData();
    bigForm.append('avatar', new Blob([oversizedBuffer], { type: 'image/png' }), 'big.png');
    const bigRes = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: bigForm,
    });
    const bigBody = (await bigRes.json()) as { error?: { code: string } };
    assert.equal(bigRes.status, 400);
    assert.equal(bigBody.error?.code, 'FILE_TOO_LARGE');

    // Valid PNG upload -> 200 and persisted in PostgreSQL
    const validForm = new FormData();
    validForm.append('avatar', new Blob([VALID_PNG_BYTES], { type: 'image/png' }), 'avatar.png');
    const uploadRes = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: validForm,
    });
    const uploadBody = (await uploadRes.json()) as {
      success: boolean;
      data: { profile: { avatar: string | null } };
    };
    assert.equal(uploadRes.status, 200);
    assert.match(uploadBody.data.profile.avatar ?? '', /^https:\/\/res\.cloudinary\.com\/demo\//);

    const dbUser = await prisma!.user.findUniqueOrThrow({ where: { email: USER_A_EMAIL } });
    assert.equal(dbUser.avatar, uploadBody.data.profile.avatar);

    // Real default Cloudinary path honestly returns 503 when credentials are unset
    const unconfiguredForm = new FormData();
    unconfiguredForm.append(
      'avatar',
      new Blob([VALID_PNG_BYTES], { type: 'image/png' }),
      'avatar.png',
    );
    const unconfiguredRes = await fetch(`${unconfiguredUploadUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: cookieA },
      body: unconfiguredForm,
    });
    const unconfiguredBody = (await unconfiguredRes.json()) as { error?: { code: string } };
    assert.equal(unconfiguredRes.status, 503);
    assert.equal(unconfiguredBody.error?.code, 'CLOUDINARY_NOT_CONFIGURED');
  });
});
