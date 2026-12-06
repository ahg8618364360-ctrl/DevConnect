import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const AUTHOR_A_EMAIL = 'day7.authora@devconnect.local';
const AUTHOR_A_USERNAME = 'day7_author_a';
const AUTHOR_B_EMAIL = 'day7.authorb@devconnect.local';
const AUTHOR_B_USERNAME = 'day7_author_b';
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

describe('Day 7 Technical Blog Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let cookieA = '';
  let cookieB = '';
  let publishedPostId = '';
  let publishedPostSlug = '';
  let draftPostSlug = '';

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 7 tests');
    await prisma.user.deleteMany({
      where: { email: { in: [AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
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

    cookieA = await registerAndGetCookie(baseUrl, {
      name: 'Day 7 Author A',
      username: AUTHOR_A_USERNAME,
      email: AUTHOR_A_EMAIL,
      password: TEST_PASSWORD,
    });

    cookieB = await registerAndGetCookie(baseUrl, {
      name: 'Day 7 Author B',
      username: AUTHOR_B_USERNAME,
      email: AUTHOR_B_EMAIL,
      password: TEST_PASSWORD,
    });
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [AUTHOR_A_EMAIL, AUTHOR_B_EMAIL] } },
      });
    }
    await closeServer();
    await disconnectDatabase();
  });

  it('[1] rejects unauthenticated blog mutations and private listing with 401', async () => {
    const createRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Unauthorized Draft Attempt',
        content: 'This content should be rejected with HTTP 401.',
      }),
    });
    assert.equal(createRes.status, 401);

    const meRes = await fetch(`${baseUrl}/api/blogs/me`);
    assert.equal(meRes.status, 401);
  });

  it('[2] validates blog input and creates published and draft posts with unique slugs', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Hi', content: 'Too short' }),
    });
    assert.equal(invalidRes.status, 400);

    const pubRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'PostgreSQL Indexing Patterns for DevConnect',
        excerpt: 'Practical B-tree and composite index strategies for Express APIs.',
        content: '## Indexing\n\n```sql\nCREATE INDEX idx_blog_pub ON "BlogPost"(published);\n```',
        published: true,
      }),
    });
    assert.equal(pubRes.status, 201);
    const pubBody = (await pubRes.json()) as {
      data: {
        post: { id: string; slug: string; published: boolean; author: { username: string } };
      };
    };
    publishedPostId = pubBody.data.post.id;
    publishedPostSlug = pubBody.data.post.slug;
    assert.equal(publishedPostSlug, 'postgresql-indexing-patterns-for-devconnect');
    assert.equal(pubBody.data.post.published, true);
    assert.equal(pubBody.data.post.author.username, AUTHOR_A_USERNAME);

    // Same title from Author B should get a collision-free unique slug
    const dupTitleRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({
        title: 'PostgreSQL Indexing Patterns for DevConnect',
        content: 'Second article sharing the same title gets a unique suffix slug cleanly.',
        published: false,
      }),
    });
    assert.equal(dupTitleRes.status, 201);
    const dupBody = (await dupTitleRes.json()) as {
      data: { post: { slug: string; published: boolean } };
    };
    draftPostSlug = dupBody.data.post.slug;
    assert.notEqual(draftPostSlug, publishedPostSlug);
    assert.equal(dupBody.data.post.published, false);
  });

  it('[3] returns published posts publicly and hides drafts from non-authors', async () => {
    const listRes = await fetch(`${baseUrl}/api/blogs?q=Indexing`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as {
      data: { posts: Array<{ slug: string; published: boolean }> };
    };
    assert.ok(listBody.data.posts.some((p) => p.slug === publishedPostSlug));
    assert.ok(!listBody.data.posts.some((p) => p.slug === draftPostSlug));

    // Fetch published post by ID and by slug
    const byIdRes = await fetch(`${baseUrl}/api/blogs/${publishedPostId}`);
    assert.equal(byIdRes.status, 200);
    const bySlugRes = await fetch(`${baseUrl}/api/blogs/${publishedPostSlug}`);
    assert.equal(bySlugRes.status, 200);

    // Non-author (guest and Author A) cannot read Author B's unpublished draft
    const draftGuestRes = await fetch(`${baseUrl}/api/blogs/${draftPostSlug}`);
    assert.equal(draftGuestRes.status, 404);
    const draftOtherRes = await fetch(`${baseUrl}/api/blogs/${draftPostSlug}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(draftOtherRes.status, 404);

    // Author B can read their own draft
    const draftOwnerRes = await fetch(`${baseUrl}/api/blogs/${draftPostSlug}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(draftOwnerRes.status, 200);
  });

  it('[4] retrieves posts by author with draft visibility scoped to the author', async () => {
    const publicAuthorRes = await fetch(`${baseUrl}/api/blogs/user/${AUTHOR_B_USERNAME}`);
    assert.equal(publicAuthorRes.status, 200);
    const publicAuthorBody = (await publicAuthorRes.json()) as {
      data: { posts: Array<{ slug: string }> };
    };
    assert.equal(publicAuthorBody.data.posts.length, 0);

    const ownerMeRes = await fetch(`${baseUrl}/api/blogs/me`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(ownerMeRes.status, 200);
    const ownerMeBody = (await ownerMeRes.json()) as {
      data: { posts: Array<{ slug: string; published: boolean }> };
    };
    assert.ok(ownerMeBody.data.posts.some((p) => p.slug === draftPostSlug && !p.published));
  });

  it('[5] enforces author ownership on update and delete, then deletes cleanly', async () => {
    const forbiddenUpdate = await fetch(`${baseUrl}/api/blogs/${publishedPostSlug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ title: 'Hijacked Title' }),
    });
    assert.equal(forbiddenUpdate.status, 403);

    const forbiddenDelete = await fetch(`${baseUrl}/api/blogs/${publishedPostSlug}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    });
    assert.equal(forbiddenDelete.status, 403);

    // Author A updates published post title and content
    const updateRes = await fetch(`${baseUrl}/api/blogs/${publishedPostId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'PostgreSQL Indexing Patterns v2',
        published: false,
      }),
    });
    assert.equal(updateRes.status, 200);
    const updateBody = (await updateRes.json()) as {
      data: { post: { title: string; published: boolean } };
    };
    assert.equal(updateBody.data.post.title, 'PostgreSQL Indexing Patterns v2');
    assert.equal(updateBody.data.post.published, false);

    // Author A deletes post
    const deleteRes = await fetch(`${baseUrl}/api/blogs/${publishedPostSlug}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await fetch(`${baseUrl}/api/blogs/${publishedPostId}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(afterDeleteRes.status, 404);
  });
});
