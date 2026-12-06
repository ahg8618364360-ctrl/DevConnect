import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { DashboardPayload } from '@devconnect/shared';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const USERS = {
  alice: { name: 'Day13 Alice', username: 'day13_alice', email: 'day13.alice@devconnect.local' },
  bob: { name: 'Day13 Bob', username: 'day13_bob', email: 'day13.bob@devconnect.local' },
  carol: { name: 'Day13 Carol', username: 'day13_carol', email: 'day13.carol@devconnect.local' },
  dave: { name: 'Day13 Dave', username: 'day13_dave', email: 'day13.dave@devconnect.local' },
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

describe('Day 13 Personalized Dashboard Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let alice: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let carol: { id: string; cookie: string };
  let dave: { id: string; cookie: string };

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 13 tests');
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(USERS).map((u) => u.email) } },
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

    alice = await registerUser(baseUrl, USERS.alice);
    bob = await registerUser(baseUrl, USERS.bob);
    carol = await registerUser(baseUrl, USERS.carol);
    dave = await registerUser(baseUrl, USERS.dave);
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: Object.values(USERS).map((u) => u.email) } },
      });
    }
    await closeServer();
    await disconnectDatabase();
  });

  it('[1] rejects unauthenticated GET /api/dashboard with 401', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(res.status, 401);
  });

  it('[2] computes real PostgreSQL stats, shared-skill suggestions, trending posts, activity, and notifications per account', async () => {
    // Skills setup: Alice & Bob share Rust and PostgreSQL
    for (const name of ['Rust', 'PostgreSQL', 'TypeScript']) {
      await fetch(`${baseUrl}/api/profiles/me/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
        body: JSON.stringify({ name }),
      });
    }
    for (const name of ['Rust', 'PostgreSQL']) {
      await fetch(`${baseUrl}/api/profiles/me/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ name }),
      });
    }

    // Create a project for Alice and a published blog + draft blog for Carol
    const projRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({
        title: 'Day13 Telemetry Engine',
        description: 'High-throughput telemetry pipeline written in Rust.',
        techStack: ['Rust', 'PostgreSQL'],
      }),
    });
    assert.equal(projRes.status, 201);

    const carolPostRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({
        title: 'Day13 Practical PostgreSQL Indexing',
        content: '## Indexing\n\nComposite indexes speed up filtered timelines cleanly.',
        excerpt: 'Composite index patterns for real apps.',
        published: true,
      }),
    });
    assert.equal(carolPostRes.status, 201);

    const carolDraftRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({
        title: 'Day13 Secret Draft Article',
        content: 'Draft content should never appear in trending posts.',
        published: false,
      }),
    });
    assert.equal(carolDraftRes.status, 201);

    // Connect Alice <-> Carol (ACCEPTED) and Alice -> Dave (PENDING)
    const connACRes = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: carol.id }),
    });
    const connACId = ((await connACRes.json()) as { data: { connection: { id: string } } }).data
      .connection.id;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${connACId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: carol.cookie },
        })
      ).status,
      200,
    );

    const connADRes = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: dave.id }),
    });
    assert.equal(connADRes.status, 201);

    // Carol endorses Alice's Rust skill
    const aliceProfileRes = await fetch(`${baseUrl}/api/profiles/${USERS.alice.username}`);
    const aliceProfile = (await aliceProfileRes.json()) as {
      data: { profile: { skills: Array<{ id: string; name: string }> } };
    };
    const aliceRustId = aliceProfile.data.profile.skills.find((s) => s.name === 'Rust')?.id;
    assert.ok(aliceRustId);

    assert.equal(
      (
        await fetch(`${baseUrl}/api/endorsements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
          body: JSON.stringify({ skillId: aliceRustId }),
        })
      ).status,
      201,
    );

    // Inspect Alice's personalized dashboard
    const aliceDashRes = await fetch(`${baseUrl}/api/dashboard`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(aliceDashRes.status, 200);
    const aliceDash = ((await aliceDashRes.json()) as { data: DashboardPayload }).data;

    assert.equal(aliceDash.user.username, USERS.alice.username);
    assert.equal(aliceDash.stats.connectionsCount, 1);
    assert.equal(aliceDash.stats.pendingSentCount, 1);
    assert.equal(aliceDash.stats.projectsCount, 1);
    assert.equal(aliceDash.stats.endorsementsCount, 1);
    assert.equal(aliceDash.stats.skillsCount, 3);
    assert.ok(aliceDash.stats.unreadNotificationsCount >= 2);

    // Suggested developers must exclude self (Alice), ACCEPTED peer (Carol), and PENDING target (Dave)
    const suggestedUsernames = aliceDash.suggestedDevelopers.map((dev) => dev.username);
    assert.ok(!suggestedUsernames.includes(USERS.alice.username));
    assert.ok(!suggestedUsernames.includes(USERS.carol.username));
    assert.ok(!suggestedUsernames.includes(USERS.dave.username));

    const bobSuggestion = aliceDash.suggestedDevelopers.find(
      (dev) => dev.username === USERS.bob.username,
    );
    assert.ok(bobSuggestion, 'Expected Bob to be suggested based on shared Rust & PostgreSQL');
    assert.equal(bobSuggestion.sharedSkills.length, 2);
    assert.match(bobSuggestion.suggestionReason, /shared skills/i);

    // Trending posts include published articles only, never drafts
    const trendingTitles = aliceDash.trendingPosts.map((item) => item.post.title);
    assert.ok(!trendingTitles.includes('Day13 Secret Draft Article'));
    assert.ok(aliceDash.trendingCriteria.length > 0);

    // Activity feed captures Alice's project, Carol's blog, connection, and endorsement
    assert.ok(aliceDash.recentActivity.length >= 3);
    assert.ok(aliceDash.recentNotifications.length >= 2);

    // Verify Bob sees his own isolated stats and gets Alice recommended back
    const bobDashRes = await fetch(`${baseUrl}/api/dashboard`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(bobDashRes.status, 200);
    const bobDash = ((await bobDashRes.json()) as { data: DashboardPayload }).data;
    assert.equal(bobDash.stats.connectionsCount, 0);
    assert.equal(bobDash.stats.projectsCount, 0);
    assert.equal(bobDash.stats.endorsementsCount, 0);
    assert.ok(bobDash.suggestedDevelopers.some((d) => d.username === USERS.alice.username));
    assert.equal(
      bobDash.recentNotifications.every((n) => n.recipientId === bob.id),
      true,
    );
  });
});
