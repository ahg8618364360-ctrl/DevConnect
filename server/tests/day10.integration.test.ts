import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const USER_A = {
  name: 'Day10 Alice',
  username: 'day10_alice',
  email: 'day10.alice@devconnect.local',
};
const USER_B = {
  name: 'Day10 Bob',
  username: 'day10_bob',
  email: 'day10.bob@devconnect.local',
};
const USER_C = {
  name: 'Day10 Carol',
  username: 'day10_carol',
  email: 'day10.carol@devconnect.local',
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

async function registerUser(
  baseUrl: string,
  user: { name: string; username: string; email: string },
): Promise<{ id: string; cookie: string }> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...user, password: TEST_PASSWORD }),
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as { data: { user: { id: string } } };
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
  assert.ok(cookie.length > 0);
  return { id: body.data.user.id, cookie };
}

async function addUserSkill(baseUrl: string, cookie: string, name: string): Promise<string> {
  const res = await fetch(`${baseUrl}/api/profiles/me/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ name }),
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as { data: { skill: { id: string } } };
  return body.data.skill.id;
}

describe('Day 10 Skill Endorsements Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let alice: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let carol: { id: string; cookie: string };
  let aliceTsId = '';
  let alicePgId = '';
  let bobTsId = '';
  let carolDockerId = '';

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 10 tests');
    await prisma.user.deleteMany({
      where: { email: { in: [USER_A.email, USER_B.email, USER_C.email] } },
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

    alice = await registerUser(baseUrl, USER_A);
    bob = await registerUser(baseUrl, USER_B);
    carol = await registerUser(baseUrl, USER_C);

    aliceTsId = await addUserSkill(baseUrl, alice.cookie, 'Day10TypeScript');
    alicePgId = await addUserSkill(baseUrl, alice.cookie, 'Day10PostgreSQL');
    bobTsId = await addUserSkill(baseUrl, bob.cookie, 'Day10TypeScript');
    carolDockerId = await addUserSkill(baseUrl, carol.cookie, 'Day10Docker');
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [USER_A.email, USER_B.email, USER_C.email] } },
      });
    }
    await closeServer();
    await disconnectDatabase();
  });

  it('[1] rejects unauthenticated mutations, invalid skill IDs, nonexistent skills, and self-endorsement', async () => {
    const unauthPost = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(unauthPost.status, 401);

    const unauthDelete = await fetch(`${baseUrl}/api/endorsements/${randomUUID()}`, {
      method: 'DELETE',
    });
    assert.equal(unauthDelete.status, 401);

    const invalidSkillId = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ skillId: 'not-a-uuid' }),
    });
    assert.equal(invalidSkillId.status, 400);

    const invalidParamGet = await fetch(`${baseUrl}/api/endorsements/skill/not-a-uuid`);
    assert.equal(invalidParamGet.status, 400);

    const missingSkill = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ skillId: randomUUID() }),
    });
    assert.equal(missingSkill.status, 404);

    const selfEndorse = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(selfEndorse.status, 400);
  });

  it('[2] rejects endorsements from unconnected developers (including pending requests)', async () => {
    const unconnected = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(unconnected.status, 403);

    // Send pending connection request Bob -> Alice (not accepted yet)
    const reqRes = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    assert.equal(reqRes.status, 201);
    const connId = ((await reqRes.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    // Pending connection must still block endorsement
    const whilePending = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(whilePending.status, 403);

    // Accept connection Bob <-> Alice cleanly for subsequent tests
    const acceptRes = await fetch(`${baseUrl}/api/connections/${connId}/accept`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(acceptRes.status, 200);
  });

  it('[3] creates valid endorsements, prevents duplicates (including concurrent bursts), and updates counts', async () => {
    // Concurrent duplicate endorsement burst from Bob on Alice's TypeScript skill
    const burst = await Promise.all([
      fetch(`${baseUrl}/api/endorsements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ skillId: aliceTsId }),
      }),
      fetch(`${baseUrl}/api/endorsements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ skillId: aliceTsId }),
      }),
      fetch(`${baseUrl}/api/endorsements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ skillId: aliceTsId }),
      }),
    ]);

    const burstStatuses = burst.map((r) => r.status).sort((a, b) => a - b);
    assert.deepEqual(burstStatuses, [201, 409, 409]);

    // Sequential duplicate check
    const dupRes = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(dupRes.status, 409);

    // Connect Carol <-> Alice as well so Carol can also endorse Alice's TypeScript skill
    const reqCA = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    const caConnId = ((await reqCA.json()) as { data: { connection: { id: string } } }).data
      .connection.id;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${caConnId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      200,
    );

    const carolEndorseTs = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({ skillId: aliceTsId }),
    });
    assert.equal(carolEndorseTs.status, 201);

    const carolEndorsePg = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({ skillId: alicePgId }),
    });
    assert.equal(carolEndorsePg.status, 201);

    // Verify GET /api/endorsements/skill/:skillId
    const skillRes = await fetch(`${baseUrl}/api/endorsements/skill/${aliceTsId}`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(skillRes.status, 200);
    const skillBody = (await skillRes.json()) as {
      data: {
        endorsementCount: number;
        viewerHasEndorsed: boolean;
        endorsements: Array<{ endorsedBy: { username: string; email?: string } }>;
      };
    };
    assert.equal(skillBody.data.endorsementCount, 2);
    assert.equal(skillBody.data.viewerHasEndorsed, true);
    assert.equal(skillBody.data.endorsements.length, 2);
    assert.equal(skillBody.data.endorsements[0].endorsedBy.email, undefined);

    // Verify GET /api/endorsements/developer/:target
    const devRes = await fetch(`${baseUrl}/api/endorsements/developer/${USER_A.username}`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(devRes.status, 200);
    const devBody = (await devRes.json()) as {
      data: {
        totalEndorsements: number;
        canEndorse: boolean;
        topSkills: Array<{ name: string; endorsementCount: number; viewerHasEndorsed: boolean }>;
      };
    };
    assert.equal(devBody.data.totalEndorsements, 3);
    assert.equal(devBody.data.canEndorse, true);
    assert.equal(devBody.data.topSkills[0].name, 'Day10TypeScript');
    assert.equal(devBody.data.topSkills[0].endorsementCount, 2);
    assert.equal(devBody.data.topSkills[0].viewerHasEndorsed, true);
  });

  it('[4] enforces endorsement ownership on creation/removal and aggregates popular skills', async () => {
    // Alice tries to spoof endorsedByUserId for Carol's skill? Wait: Alice IS connected to Carol!
    const spoofAttempt = await fetch(`${baseUrl}/api/endorsements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ skillId: carolDockerId, endorsedByUserId: bob.id }),
    });
    assert.equal(spoofAttempt.status, 201);
    const spoofBody = (await spoofAttempt.json()) as {
      data: {
        endorsement: { id: string; endorsedByUserId: string; endorsedBy: { username: string } };
      };
    };
    // Server ignores untrusted client identity and binds authenticated user (alice)
    assert.equal(spoofBody.data.endorsement.endorsedByUserId, alice.id);
    assert.equal(spoofBody.data.endorsement.endorsedBy.username, USER_A.username);

    // Carol (skill owner) and Bob (unrelated third party) cannot delete Alice's endorsement
    const carolDelete = await fetch(
      `${baseUrl}/api/endorsements/${spoofBody.data.endorsement.id}`,
      {
        method: 'DELETE',
        headers: { Cookie: carol.cookie },
      },
    );
    assert.equal(carolDelete.status, 403);

    const bobDelete = await fetch(`${baseUrl}/api/endorsements/${spoofBody.data.endorsement.id}`, {
      method: 'DELETE',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(bobDelete.status, 403);

    // Owner of the endorsement (Alice) can withdraw it cleanly
    const aliceDelete = await fetch(
      `${baseUrl}/api/endorsements/${spoofBody.data.endorsement.id}`,
      {
        method: 'DELETE',
        headers: { Cookie: alice.cookie },
      },
    );
    assert.equal(aliceDelete.status, 200);
    const deleteBody = (await aliceDelete.json()) as { data: { endorsementCount: number } };
    assert.equal(deleteBody.data.endorsementCount, 0);

    // Double delete returns 404
    const secondDelete = await fetch(
      `${baseUrl}/api/endorsements/${spoofBody.data.endorsement.id}`,
      {
        method: 'DELETE',
        headers: { Cookie: alice.cookie },
      },
    );
    assert.equal(secondDelete.status, 404);

    // Also let Alice endorse Bob's Day10TypeScript so popular skills aggregates across developers
    assert.equal(
      (
        await fetch(`${baseUrl}/api/endorsements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
          body: JSON.stringify({ skillId: bobTsId }),
        })
      ).status,
      201,
    );

    const popularRes = await fetch(`${baseUrl}/api/endorsements/popular-skills?limit=25`);
    assert.equal(popularRes.status, 200);
    const popularBody = (await popularRes.json()) as {
      data: {
        skills: Array<{ name: string; developerCount: number; endorsementCount: number }>;
      };
    };
    const tsPopular = popularBody.data.skills.find((s) => s.name === 'Day10TypeScript');
    assert.ok(tsPopular, 'Expected Day10TypeScript in popular skills');
    assert.equal(tsPopular.developerCount, 2);
    assert.equal(tsPopular.endorsementCount, 3);
  });
});
