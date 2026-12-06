import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const USER_1 = {
  name: 'Elena Rostova',
  username: 'elena_rust',
  email: 'day8.elena@devconnect.local',
  location: 'Berlin, Germany',
  bio: 'Systems and WebAssembly engineer.',
  skills: ['Rust', 'WebAssembly'],
};

const USER_2 = {
  name: 'Rohan Kulkarni',
  username: 'rohan_k8s',
  email: 'day8.rohan@devconnect.local',
  location: 'Bengaluru, India',
  bio: 'Kubernetes and Go platform architect.',
  skills: ['Go', 'Kubernetes', 'TypeScript'],
};

const USER_3 = {
  name: 'Sofia Alvarez',
  username: 'sofia_ml',
  email: 'day8.sofia@devconnect.local',
  location: 'Madrid, Spain',
  bio: 'Applied ML and Python infrastructure builder.',
  skills: ['Python', 'PostgreSQL'],
};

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

async function seedTestDeveloper(baseUrl: string, spec: typeof USER_1): Promise<string> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: spec.name,
      username: spec.username,
      email: spec.email,
      password: TEST_PASSWORD,
    }),
  });
  assert.equal(res.status, 201);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
  assert.ok(cookie.length > 0);

  const profileRes = await fetch(`${baseUrl}/api/profiles/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      location: spec.location,
      bio: spec.bio,
    }),
  });
  assert.equal(profileRes.status, 200);

  for (const skill of spec.skills) {
    const skillRes = await fetch(`${baseUrl}/api/profiles/me/skills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: skill }),
    });
    assert.equal(skillRes.status, 201);
  }

  return cookie;
}

describe('Day 8 Developer Discovery Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 8 tests');
    await prisma.user.deleteMany({
      where: { email: { in: [USER_1.email, USER_2.email, USER_3.email] } },
    });

    const app = createApp({
      authRateLimits: {
        register: { max: 50, windowMs: 60_000 },
        login: { max: 50, windowMs: 60_000 },
      },
    });
    const started = await startTestServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;

    await seedTestDeveloper(baseUrl, USER_1);
    await seedTestDeveloper(baseUrl, USER_2);
    await seedTestDeveloper(baseUrl, USER_3);
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [USER_1.email, USER_2.email, USER_3.email] } },
      });
    }
    await closeServer();
    await disconnectDatabase();
  });

  it('[1] returns developers without exposing private email or passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/users?limit=20`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      data: {
        users: Array<Record<string, unknown>>;
        pagination: { page: number; limit: number; total: number; totalPages: number };
        filters: { availableSkills: string[]; availableLocations: string[] };
      };
    };

    assert.ok(body.data.users.length >= 3);
    assert.ok(body.data.pagination.total >= 3);
    for (const user of body.data.users) {
      assert.equal('email' in user, false);
      assert.equal('passwordHash' in user, false);
      assert.ok(typeof user.username === 'string');
      assert.ok(Array.isArray(user.skills));
    }
    assert.ok(body.data.filters.availableSkills.includes('Rust'));
    assert.ok(body.data.filters.availableLocations.includes('Berlin, Germany'));
  });

  it('[2] searches by developer name and username (with optional @ prefix)', async () => {
    const byName = await fetch(`${baseUrl}/api/users?q=Elena`);
    assert.equal(byName.status, 200);
    const byNameBody = (await byName.json()) as {
      data: { users: Array<{ username: string }> };
    };
    assert.ok(byNameBody.data.users.some((u) => u.username === 'elena_rust'));

    const byHandle = await fetch(`${baseUrl}/api/users?q=@rohan_k8s`);
    assert.equal(byHandle.status, 200);
    const byHandleBody = (await byHandle.json()) as {
      data: { users: Array<{ username: string }> };
    };
    assert.equal(byHandleBody.data.users.length, 1);
    assert.equal(byHandleBody.data.users[0].username, 'rohan_k8s');
  });

  it('[3] filters by skill, location, and combined filters', async () => {
    const bySkill = await fetch(`${baseUrl}/api/users?skill=WebAssembly`);
    assert.equal(bySkill.status, 200);
    const bySkillBody = (await bySkill.json()) as {
      data: { users: Array<{ username: string }> };
    };
    assert.equal(bySkillBody.data.users.length, 1);
    assert.equal(bySkillBody.data.users[0].username, 'elena_rust');

    const byLocation = await fetch(`${baseUrl}/api/users?location=Madrid`);
    assert.equal(byLocation.status, 200);
    const byLocationBody = (await byLocation.json()) as {
      data: { users: Array<{ username: string }> };
    };
    assert.equal(byLocationBody.data.users.length, 1);
    assert.equal(byLocationBody.data.users[0].username, 'sofia_ml');

    const combined = await fetch(
      `${baseUrl}/api/users?q=rohan&skill=Kubernetes&location=Bengaluru`,
    );
    assert.equal(combined.status, 200);
    const combinedBody = (await combined.json()) as {
      data: { users: Array<{ username: string }> };
    };
    assert.equal(combinedBody.data.users.length, 1);
    assert.equal(combinedBody.data.users[0].username, 'rohan_k8s');
  });

  it('[4] supports pagination, sorting, and rejects invalid query params', async () => {
    const page1Res = await fetch(`${baseUrl}/api/users?page=1&limit=2&sort=name_asc`);
    assert.equal(page1Res.status, 200);
    const page1 = (await page1Res.json()) as {
      data: {
        users: Array<{ name: string }>;
        pagination: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPrevPage: boolean;
        };
      };
    };
    assert.equal(page1.data.users.length, 2);
    assert.equal(page1.data.pagination.page, 1);
    assert.equal(page1.data.pagination.limit, 2);
    assert.equal(page1.data.pagination.hasPrevPage, false);
    assert.equal(page1.data.pagination.hasNextPage, true);
    assert.ok(
      page1.data.users[0].name.localeCompare(page1.data.users[1].name, undefined, {
        sensitivity: 'base',
      }) <= 0,
    );

    const page2Res = await fetch(`${baseUrl}/api/users?page=2&limit=2&sort=name_asc`);
    assert.equal(page2Res.status, 200);
    const page2 = (await page2Res.json()) as {
      data: {
        users: Array<{ name: string }>;
        pagination: { page: number; hasPrevPage: boolean };
      };
    };
    assert.ok(page2.data.users.length >= 1);
    assert.equal(page2.data.pagination.page, 2);
    assert.equal(page2.data.pagination.hasPrevPage, true);

    const invalidRes = await fetch(`${baseUrl}/api/users?page=0&limit=999`);
    assert.equal(invalidRes.status, 400);
  });
});
