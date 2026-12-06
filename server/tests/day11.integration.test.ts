import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { SOCKET_EVENTS, type NotificationRealtimePayload } from '@devconnect/shared';
import { io as createSocketClient, type Socket } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';
import { closeSocketServer, initSocketServer } from '../src/lib/socket.js';

const USER_A = {
  name: 'Day11 Alice',
  username: 'day11_alice',
  email: 'day11.alice@devconnect.local',
};
const USER_B = {
  name: 'Day11 Bob',
  username: 'day11_bob',
  email: 'day11.bob@devconnect.local',
};
const USER_C = {
  name: 'Day11 Carol',
  username: 'day11_carol',
  email: 'day11.carol@devconnect.local',
};
const TEST_PASSWORD = 'StrongPassword123!';

async function startRealtimeTestServer(app: ReturnType<typeof createApp>) {
  const httpServer = createServer(app);
  initSocketServer(httpServer);

  return new Promise<{ baseUrl: string; close: () => Promise<void> }>((resolve) => {
    httpServer.listen(0, () => {
      const { port } = httpServer.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: async () => {
          await closeSocketServer();
          if (httpServer.listening) {
            await new Promise<void>((res, rej) => {
              httpServer.close((err) => (err ? rej(err) : res()));
            });
          }
        },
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

function connectSocket(
  baseUrl: string,
  options?: { cookie?: string; auth?: Record<string, unknown> },
): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createSocketClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      ...(options?.auth ? { auth: options.auth } : {}),
      ...(options?.cookie ? { extraHeaders: { cookie: options.cookie } } : {}),
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connection timed out'));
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

function waitForEvent<T>(socket: Socket, eventName: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for socket event "${eventName}"`));
    }, timeoutMs);

    socket.once(eventName, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('Day 11 Real-Time Notifications Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let alice: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let carol: { id: string; cookie: string };

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 11 tests');
    await prisma.user.deleteMany({
      where: { email: { in: [USER_A.email, USER_B.email, USER_C.email] } },
    });

    const app = createApp({
      authRateLimits: {
        register: { max: 50, windowMs: 60_000 },
        login: { max: 50, windowMs: 60_000 },
      },
    });
    const started = await startRealtimeTestServer(app);
    baseUrl = started.baseUrl;
    closeServer = started.close;

    alice = await registerUser(baseUrl, USER_A);
    bob = await registerUser(baseUrl, USER_B);
    carol = await registerUser(baseUrl, USER_C);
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

  it('[1] rejects unauthenticated REST requests and unauthenticated or spoofed Socket.io handshakes', async () => {
    const fakeId = randomUUID();
    for (const ep of [
      { method: 'GET', path: '/api/notifications' },
      { method: 'GET', path: '/api/notifications/unread-count' },
      { method: 'PATCH', path: '/api/notifications/read-all' },
      { method: 'PATCH', path: `/api/notifications/${fakeId}/read` },
    ]) {
      const res = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(res.status, 401);
    }

    await assert.rejects(
      () => connectSocket(baseUrl),
      (err: Error) => err.message.includes('UNAUTHORIZED'),
    );

    await assert.rejects(
      () =>
        connectSocket(baseUrl, {
          cookie: 'devconnect_token=forged.jwt.token',
          auth: { userId: alice.id },
        }),
      (err: Error) => err.message.includes('UNAUTHORIZED'),
    );
  });

  it('[2] delivers connection request, accepted connection, and skill endorsement notifications to recipient rooms only', async () => {
    // Pass spoofed auth.userId as Carol to verify server strictly uses verified JWT user room
    const socketAlice = await connectSocket(baseUrl, {
      cookie: alice.cookie,
      auth: { userId: bob.id },
    });
    const socketBob = await connectSocket(baseUrl, { cookie: bob.cookie });

    const aliceUnexpected: string[] = [];
    const bobUnexpected: string[] = [];

    try {
      // 1. Connection request Alice -> Bob
      const aliceWatch1 = (payload: NotificationRealtimePayload) =>
        aliceUnexpected.push(payload.notification.id);
      socketAlice.on(SOCKET_EVENTS.NOTIFICATION_NEW, aliceWatch1);

      const bobReqPromise = waitForEvent<NotificationRealtimePayload>(
        socketBob,
        SOCKET_EVENTS.NOTIFICATION_NEW,
      );
      const sendRes = await fetch(`${baseUrl}/api/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
        body: JSON.stringify({ receiverId: bob.id }),
      });
      assert.equal(sendRes.status, 201);
      const connectionId = ((await sendRes.json()) as { data: { connection: { id: string } } }).data
        .connection.id;

      const bobNotif = await bobReqPromise;
      assert.equal(bobNotif.notification.recipientId, bob.id);
      assert.equal(bobNotif.notification.actorId, alice.id);
      assert.equal(bobNotif.notification.type, 'CONNECTION_REQUEST');
      assert.equal(bobNotif.unreadCount, 1);

      await new Promise((r) => setTimeout(r, 100));
      assert.equal(aliceUnexpected.length, 0);
      socketAlice.off(SOCKET_EVENTS.NOTIFICATION_NEW, aliceWatch1);

      // 2. Bob accepts connection -> Alice gets CONNECTION_ACCEPTED
      const bobWatch2 = (payload: NotificationRealtimePayload) =>
        bobUnexpected.push(payload.notification.id);
      socketBob.on(SOCKET_EVENTS.NOTIFICATION_NEW, bobWatch2);

      const aliceAcceptPromise = waitForEvent<NotificationRealtimePayload>(
        socketAlice,
        SOCKET_EVENTS.NOTIFICATION_NEW,
      );
      const acceptRes = await fetch(`${baseUrl}/api/connections/${connectionId}/accept`, {
        method: 'PATCH',
        headers: { Cookie: bob.cookie },
      });
      assert.equal(acceptRes.status, 200);

      const aliceAcceptNotif = await aliceAcceptPromise;
      assert.equal(aliceAcceptNotif.notification.recipientId, alice.id);
      assert.equal(aliceAcceptNotif.notification.actorId, bob.id);
      assert.equal(aliceAcceptNotif.notification.type, 'CONNECTION_ACCEPTED');
      assert.equal(aliceAcceptNotif.unreadCount, 1);

      await new Promise((r) => setTimeout(r, 100));
      assert.equal(bobUnexpected.length, 0);

      // 3. Alice adds skill, Bob endorses -> Alice gets SKILL_ENDORSED
      const skillRes = await fetch(`${baseUrl}/api/profiles/me/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
        body: JSON.stringify({ name: 'TypeScript' }),
      });
      assert.equal(skillRes.status, 201);
      const skillId = ((await skillRes.json()) as { data: { skill: { id: string } } }).data.skill
        .id;

      const aliceEndorsePromise = waitForEvent<NotificationRealtimePayload>(
        socketAlice,
        SOCKET_EVENTS.NOTIFICATION_NEW,
      );
      const endorseRes = await fetch(`${baseUrl}/api/endorsements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ skillId }),
      });
      assert.equal(endorseRes.status, 201);

      const aliceEndorseNotif = await aliceEndorsePromise;
      assert.equal(aliceEndorseNotif.notification.recipientId, alice.id);
      assert.equal(aliceEndorseNotif.notification.actorId, bob.id);
      assert.equal(aliceEndorseNotif.notification.type, 'SKILL_ENDORSED');
      assert.match(aliceEndorseNotif.notification.message, /TypeScript/);
      assert.equal(aliceEndorseNotif.unreadCount, 2);

      await new Promise((r) => setTimeout(r, 100));
      assert.equal(bobUnexpected.length, 0);
    } finally {
      socketAlice.disconnect();
      socketBob.disconnect();
    }
  });

  it('[3] persists notifications when offline, enforces read ownership, and marks single/all read', async () => {
    // Carol sends connection request to offline Alice -> persisted in PostgreSQL
    const carolReq = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: carol.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    assert.equal(carolReq.status, 201);

    const aliceListRes = await fetch(`${baseUrl}/api/notifications`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(aliceListRes.status, 200);
    const aliceListBody = (await aliceListRes.json()) as {
      data: {
        notifications: Array<{ id: string; recipientId: string; read: boolean; type: string }>;
        unreadCount: number;
      };
    };
    assert.equal(aliceListBody.data.unreadCount, 3);
    assert.equal(aliceListBody.data.notifications.length, 3);
    assert.equal(aliceListBody.data.notifications[0].type, 'CONNECTION_REQUEST');

    const aliceFirstNotifId = aliceListBody.data.notifications[0].id;

    // Authorization check: Bob cannot mark Alice's notification as read (403)
    const bobTamper = await fetch(`${baseUrl}/api/notifications/${aliceFirstNotifId}/read`, {
      method: 'PATCH',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(bobTamper.status, 403);

    // Invalid and nonexistent IDs return 400 / 404
    assert.equal(
      (
        await fetch(`${baseUrl}/api/notifications/not-a-uuid/read`, {
          method: 'PATCH',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/notifications/${randomUUID()}/read`, {
          method: 'PATCH',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      404,
    );

    // Alice marks one notification read -> unreadCount drops from 3 to 2
    const markOneRes = await fetch(`${baseUrl}/api/notifications/${aliceFirstNotifId}/read`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(markOneRes.status, 200);
    const markOneBody = (await markOneRes.json()) as {
      data: { notification: { read: boolean }; unreadCount: number };
    };
    assert.equal(markOneBody.data.notification.read, true);
    assert.equal(markOneBody.data.unreadCount, 2);

    // unreadOnly filter returns only the remaining 2 unread items
    const unreadOnlyRes = await fetch(`${baseUrl}/api/notifications?unreadOnly=true`, {
      headers: { Cookie: alice.cookie },
    });
    const unreadOnlyBody = (await unreadOnlyRes.json()) as {
      data: { notifications: unknown[]; unreadCount: number };
    };
    assert.equal(unreadOnlyBody.data.notifications.length, 2);
    assert.equal(unreadOnlyBody.data.unreadCount, 2);

    // Mark all read -> unreadCount becomes 0
    const markAllRes = await fetch(`${baseUrl}/api/notifications/read-all`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(markAllRes.status, 200);
    const markAllBody = (await markAllRes.json()) as {
      data: { updatedCount: number; unreadCount: number };
    };
    assert.equal(markAllBody.data.updatedCount, 2);
    assert.equal(markAllBody.data.unreadCount, 0);

    const unreadCountRes = await fetch(`${baseUrl}/api/notifications/unread-count`, {
      headers: { Cookie: alice.cookie },
    });
    const unreadCountBody = (await unreadCountRes.json()) as { data: { unreadCount: number } };
    assert.equal(unreadCountBody.data.unreadCount, 0);
  });
});
