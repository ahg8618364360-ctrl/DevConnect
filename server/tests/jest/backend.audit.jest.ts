import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { SOCKET_EVENTS, type NotificationRealtimePayload } from '@devconnect/shared';
import jwt from 'jsonwebtoken';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { createApp } from '../../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../../src/lib/prisma.js';
import { closeSocketServer, initSocketServer } from '../../src/lib/socket.js';

const USERS = {
  alice: { name: 'Jest Alice', username: 'jest_alice', email: 'jest.alice@devconnect.local' },
  bob: { name: 'Jest Bob', username: 'jest_bob', email: 'jest.bob@devconnect.local' },
  carol: { name: 'Jest Carol', username: 'jest_carol', email: 'jest.carol@devconnect.local' },
};
const PASSWORD = 'StrongPassword123!';

async function registerAccount(
  baseUrl: string,
  user: { name: string; username: string; email: string },
): Promise<{ id: string; cookie: string }> {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...user, password: PASSWORD }),
  });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { data: { user: { id: string } } };
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
  expect(cookie.length).toBeGreaterThan(0);
  return { id: body.data.user.id, cookie };
}

function connectSocket(baseUrl: string, cookie?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      ...(cookie ? { extraHeaders: { cookie } } : {}),
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket timeout'));
    }, 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(err);
    });
  });
}

describe('DevConnect Day 14 Jest Backend QA & Security Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let alice: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let carol: { id: string; cookie: string };
  const prisma = getPrismaClient();

  beforeAll(async () => {
    expect(prisma).toBeTruthy();
    await prisma!.user.deleteMany({
      where: { email: { in: Object.values(USERS).map((u) => u.email) } },
    });

    const app = createApp({
      authRateLimits: {
        register: { max: 50, windowMs: 60_000 },
        login: { max: 50, windowMs: 60_000 },
      },
      avatarUploadFn: async () => 'https://res.cloudinary.com/demo/image/upload/jest-avatar.png',
    });

    const httpServer = createServer(app);
    initSocketServer(httpServer);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        const { port } = httpServer.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    closeServer = async () => {
      await closeSocketServer();
      if (httpServer.listening) {
        await new Promise<void>((res, rej) => httpServer.close((err) => (err ? rej(err) : res())));
      }
    };

    alice = await registerAccount(baseUrl, USERS.alice);
    bob = await registerAccount(baseUrl, USERS.bob);
    carol = await registerAccount(baseUrl, USERS.carol);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: Object.values(USERS).map((u) => u.email) } },
      });
    }
    await closeServer();
    await disconnectDatabase();
  });

  it('validates registration, login, logout, and authentication middleware', async () => {
    const dupReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...USERS.alice, password: PASSWORD }),
    });
    expect(dupReg.status).toBe(409);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: USERS.alice.email, password: 'WrongPassword123!' }),
    });
    expect(badLogin.status).toBe(401);

    const okLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: USERS.alice.email, password: PASSWORD, rememberMe: false }),
    });
    expect(okLogin.status).toBe(200);
    const sessionCookie = (okLogin.headers.get('set-cookie') ?? '').split(';')[0];
    expect(okLogin.headers.get('set-cookie') ?? '').not.toMatch(/Max-Age=/i);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: sessionCookie } });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { data: { user: Record<string, unknown> } };
    expect(meBody.data.user.passwordHash).toBeUndefined();

    // Tampered JWT must fail auth middleware
    const forgedJwt = jwt.sign(
      { sub: alice.id, email: USERS.alice.email },
      'wrong-secret-key-min-32-chars-long',
    );
    const tamperedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `devconnect_token=${forgedJwt}` },
    });
    expect(tamperedMe.status).toBe(401);

    // Logout clears cookie
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie },
    });
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie') ?? '').toMatch(/devconnect_token=;/);
  });

  it('supports profile CRUD, skills CRUD, avatar file security, and project CRUD with ownership', async () => {
    const patchProfile = await fetch(`${baseUrl}/api/profiles/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ bio: 'Building clean APIs', location: 'Hyderabad' }),
    });
    expect(patchProfile.status).toBe(200);

    // Reject javascript: URL injection in profile social links
    const xssUrlPatch = await fetch(`${baseUrl}/api/profiles/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ githubUrl: 'javascript:alert(1)' }),
    });
    expect(xssUrlPatch.status).toBe(400);

    // Public profile never leaks private email
    const publicRes = await fetch(`${baseUrl}/api/profiles/${USERS.alice.username}`);
    expect(publicRes.status).toBe(200);
    const pubBody = (await publicRes.json()) as { data: { profile: Record<string, unknown> } };
    expect(pubBody.data.profile.email).toBeUndefined();
    expect(pubBody.data.profile.passwordHash).toBeUndefined();

    // Avatar spoofed magic bytes rejected (400), valid PNG accepted (200)
    const spoofForm = new FormData();
    spoofForm.append('avatar', new Blob(['#!/bin/sh\necho bad'], { type: 'image/png' }), 'bad.png');
    const spoofAvatar = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: alice.cookie },
      body: spoofForm,
    });
    expect(spoofAvatar.status).toBe(400);

    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const validForm = new FormData();
    validForm.append('avatar', new Blob([pngHeader], { type: 'image/png' }), 'avatar.png');
    const validAvatar = await fetch(`${baseUrl}/api/profiles/me/avatar`, {
      method: 'POST',
      headers: { Cookie: alice.cookie },
      body: validForm,
    });
    expect(validAvatar.status).toBe(200);

    // Project CRUD + ownership check
    const createProj = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({
        title: 'Jest Distributed Tracer',
        description: 'OpenTelemetry tracing library for Express and PostgreSQL.',
        techStack: ['TypeScript', 'PostgreSQL'],
      }),
    });
    expect(createProj.status).toBe(201);
    const projId = ((await createProj.json()) as { data: { project: { id: string } } }).data.project
      .id;

    const bobEditProj = await fetch(`${baseUrl}/api/projects/${projId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ title: 'Hijacked' }),
    });
    expect(bobEditProj.status).toBe(403);

    const aliceDelProj = await fetch(`${baseUrl}/api/projects/${projId}`, {
      method: 'DELETE',
      headers: { Cookie: alice.cookie },
    });
    expect(aliceDelProj.status).toBe(200);
  });

  it('supports blog CRUD, draft visibility isolation, and developer discovery filters', async () => {
    const draftRes = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({
        title: 'Jest Internal Draft',
        content: 'Detailed draft walkthrough with SQL and Node patterns.',
        published: false,
      }),
    });
    expect(draftRes.status).toBe(201);
    const draftSlug = ((await draftRes.json()) as { data: { post: { slug: string } } }).data.post
      .slug;

    // Draft hidden from Bob
    const bobViewDraft = await fetch(`${baseUrl}/api/blogs/${draftSlug}`, {
      headers: { Cookie: bob.cookie },
    });
    expect(bobViewDraft.status).toBe(404);

    // Publish and verify public discovery + delete ownership
    const pubUpdate = await fetch(`${baseUrl}/api/blogs/${draftSlug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ published: true }),
    });
    expect(pubUpdate.status).toBe(200);

    const bobDeleteAttempt = await fetch(`${baseUrl}/api/blogs/${draftSlug}`, {
      method: 'DELETE',
      headers: { Cookie: bob.cookie },
    });
    expect(bobDeleteAttempt.status).toBe(403);

    // Developer search by name/location without exposing email
    const searchRes = await fetch(
      `${baseUrl}/api/users?q=${USERS.alice.username}&location=Hyderabad`,
    );
    expect(searchRes.status).toBe(200);
    const searchBody = (await searchRes.json()) as {
      data: { users: Array<Record<string, unknown>> };
    };
    expect(searchBody.data.users.length).toBe(1);
    expect(searchBody.data.users[0].email).toBeUndefined();
  });

  it('handles connections, skill endorsements, and real-time authenticated notifications', async () => {
    // Alice adds skill PostgreSQL
    const addSkillRes = await fetch(`${baseUrl}/api/profiles/me/skills`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ name: 'PostgreSQL' }),
    });
    expect(addSkillRes.status).toBe(201);
    const skillId = ((await addSkillRes.json()) as { data: { skill: { id: string } } }).data.skill
      .id;

    // Unconnected Bob cannot endorse (403); Alice cannot self-endorse (400)
    expect(
      (
        await fetch(`${baseUrl}/api/endorsements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
          body: JSON.stringify({ skillId }),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await fetch(`${baseUrl}/api/endorsements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
          body: JSON.stringify({ skillId }),
        })
      ).status,
    ).toBe(400);

    // Unauthenticated socket fails
    await expect(connectSocket(baseUrl)).rejects.toThrow();

    const socketAlice = await connectSocket(baseUrl, alice.cookie);
    const socketBob = await connectSocket(baseUrl, bob.cookie);

    try {
      // Bob requests connection -> Alice receives live Socket.io notification
      const aliceNotifPromise = new Promise<NotificationRealtimePayload>((resolve) => {
        socketAlice.once(SOCKET_EVENTS.NOTIFICATION_NEW, resolve);
      });
      const reqRes = await fetch(`${baseUrl}/api/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ receiverId: alice.id }),
      });
      expect(reqRes.status).toBe(201);
      const connId = ((await reqRes.json()) as { data: { connection: { id: string } } }).data
        .connection.id;

      const reqNotif = await aliceNotifPromise;
      expect(reqNotif.notification.type).toBe('CONNECTION_REQUEST');

      // Duplicate reverse request blocked (409); unauthorized third-party accept blocked (403)
      expect(
        (
          await fetch(`${baseUrl}/api/connections`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
            body: JSON.stringify({ receiverId: bob.id }),
          })
        ).status,
      ).toBe(409);
      expect(
        (
          await fetch(`${baseUrl}/api/connections/${connId}/accept`, {
            method: 'PATCH',
            headers: { Cookie: carol.cookie },
          })
        ).status,
      ).toBe(403);

      // Alice accepts -> Bob receives live CONNECTION_ACCEPTED notification
      const bobNotifPromise = new Promise<NotificationRealtimePayload>((resolve) => {
        socketBob.once(SOCKET_EVENTS.NOTIFICATION_NEW, resolve);
      });
      expect(
        (
          await fetch(`${baseUrl}/api/connections/${connId}/accept`, {
            method: 'PATCH',
            headers: { Cookie: alice.cookie },
          })
        ).status,
      ).toBe(200);
      const acceptNotif = await bobNotifPromise;
      expect(acceptNotif.notification.type).toBe('CONNECTION_ACCEPTED');

      // Connected Bob endorses Alice's skill, then duplicate attempt fails (409)
      const endorsePromise = new Promise<NotificationRealtimePayload>((resolve) => {
        socketAlice.once(SOCKET_EVENTS.NOTIFICATION_NEW, resolve);
      });
      expect(
        (
          await fetch(`${baseUrl}/api/endorsements`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
            body: JSON.stringify({ skillId }),
          })
        ).status,
      ).toBe(201);
      const endorseNotif = await endorsePromise;
      expect(endorseNotif.notification.type).toBe('SKILL_ENDORSED');

      expect(
        (
          await fetch(`${baseUrl}/api/endorsements`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
            body: JSON.stringify({ skillId }),
          })
        ).status,
      ).toBe(409);

      // Notifications authorization & mark-all-read
      expect(
        (
          await fetch(`${baseUrl}/api/notifications/${randomUUID()}/read`, {
            method: 'PATCH',
            headers: { Cookie: alice.cookie },
          })
        ).status,
      ).toBe(404);
      expect(
        (
          await fetch(`${baseUrl}/api/notifications/${endorseNotif.notification.id}/read`, {
            method: 'PATCH',
            headers: { Cookie: carol.cookie },
          })
        ).status,
      ).toBe(403);

      const markAll = await fetch(`${baseUrl}/api/notifications/read-all`, {
        method: 'PATCH',
        headers: { Cookie: alice.cookie },
      });
      expect(markAll.status).toBe(200);
    } finally {
      socketAlice.disconnect();
      socketBob.disconnect();
    }
  });
});
