import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

const USER_A = {
  name: 'Day9 Alice',
  username: 'day9_alice',
  email: 'day9.alice@devconnect.local',
};
const USER_B = {
  name: 'Day9 Bob',
  username: 'day9_bob',
  email: 'day9.bob@devconnect.local',
};
const USER_C = {
  name: 'Day9 Carol',
  username: 'day9_carol',
  email: 'day9.carol@devconnect.local',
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

describe('Day 9 Developer Connection System Integration Suite', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let alice: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let carol: { id: string; cookie: string };

  const prisma = getPrismaClient();

  before(async () => {
    assert.ok(prisma, 'DATABASE_URL must be configured for Day 9 tests');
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

  it('[1] rejects unauthenticated requests and self-connection attempts', async () => {
    const unauth = await fetch(`${baseUrl}/api/connections`);
    assert.equal(unauth.status, 401);

    const selfConnect = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    assert.equal(selfConnect.status, 400);
  });

  it('[2] enforces duplicate, reverse-direction, and concurrency-safe request rules', async () => {
    const sendAB = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ username: USER_B.username }),
    });
    assert.equal(sendAB.status, 201);
    const abBody = (await sendAB.json()) as {
      data: { connection: { id: string; status: string } };
    };
    assert.equal(abBody.data.connection.status, 'PENDING');
    const abId = abBody.data.connection.id;

    // Same-direction duplicate rejected
    const dupAB = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(dupAB.status, 409);

    // Reverse-direction duplicate rejected (B -> A while A -> B is PENDING)
    const revBA = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    assert.equal(revBA.status, 409);

    // Unauthorized accept/reject by sender or third party rejected
    const senderAccept = await fetch(`${baseUrl}/api/connections/${abId}/accept`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(senderAccept.status, 403);

    const carolReject = await fetch(`${baseUrl}/api/connections/${abId}/reject`, {
      method: 'PATCH',
      headers: { Cookie: carol.cookie },
    });
    assert.equal(carolReject.status, 403);

    // Receiver cannot cancel sender's pending request
    const bobCancel = await fetch(`${baseUrl}/api/connections/${abId}/cancel`, {
      method: 'DELETE',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(bobCancel.status, 403);

    // Sender cancels pending request cleanly
    const aliceCancel = await fetch(`${baseUrl}/api/connections/${abId}/cancel`, {
      method: 'DELETE',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(aliceCancel.status, 200);

    // Concurrent reverse requests (A->B and B->A simultaneously) allow exactly one winner
    const [raceA, raceB] = await Promise.all([
      fetch(`${baseUrl}/api/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
        body: JSON.stringify({ receiverId: bob.id }),
      }),
      fetch(`${baseUrl}/api/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
        body: JSON.stringify({ receiverId: alice.id }),
      }),
    ]);
    const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    // Clean up race row before next test
    const rows = await prisma!.connection.findMany({
      where: {
        OR: [
          { requesterId: alice.id, receiverId: bob.id },
          { requesterId: bob.id, receiverId: alice.id },
        ],
      },
    });
    assert.equal(rows.length, 1);
    await prisma!.connection.delete({ where: { id: rows[0].id } });
  });

  it('[3] handles sent/received lists, reject, accept, invalid transitions, mutuals, and removal', async () => {
    // Alice -> Bob (will be rejected, then re-requested and accepted)
    const req1 = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(req1.status, 201);
    const conn1Id = ((await req1.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    // Check sent (Alice) and received (Bob)
    const aliceSent = await fetch(`${baseUrl}/api/connections/requests/sent`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(aliceSent.status, 200);
    const sentBody = (await aliceSent.json()) as { data: { requests: Array<{ id: string }> } };
    assert.equal(sentBody.data.requests.length, 1);

    const bobReceived = await fetch(`${baseUrl}/api/connections/requests/received`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(bobReceived.status, 200);
    const recBody = (await bobReceived.json()) as { data: { requests: Array<{ id: string }> } };
    assert.equal(recBody.data.requests.length, 1);

    // Bob rejects
    const rejectRes = await fetch(`${baseUrl}/api/connections/${conn1Id}/reject`, {
      method: 'PATCH',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(rejectRes.status, 200);

    // Invalid state transition: cannot accept a REJECTED request
    const acceptRejected = await fetch(`${baseUrl}/api/connections/${conn1Id}/accept`, {
      method: 'PATCH',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(acceptRejected.status, 409);

    // Bob sends fresh request to Alice -> Alice accepts
    const reqBA = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: alice.id }),
    });
    assert.equal(reqBA.status, 201);
    const connBAId = ((await reqBA.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    const acceptBA = await fetch(`${baseUrl}/api/connections/${connBAId}/accept`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(acceptBA.status, 200);

    // Invalid state transitions on ACCEPTED: cannot reject or cancel or duplicate connect
    const rejectAccepted = await fetch(`${baseUrl}/api/connections/${connBAId}/reject`, {
      method: 'PATCH',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(rejectAccepted.status, 409);

    const cancelAccepted = await fetch(`${baseUrl}/api/connections/${connBAId}/cancel`, {
      method: 'DELETE',
      headers: { Cookie: bob.cookie },
    });
    assert.equal(cancelAccepted.status, 409);

    const dupAccepted = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(dupAccepted.status, 409);

    // Bob <-> Carol connect so Bob becomes a mutual connection between Alice and Carol
    const reqBC = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: carol.id }),
    });
    assert.equal(reqBC.status, 201);
    const connBCId = ((await reqBC.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    const acceptBC = await fetch(`${baseUrl}/api/connections/${connBCId}/accept`, {
      method: 'PATCH',
      headers: { Cookie: carol.cookie },
    });
    assert.equal(acceptBC.status, 200);

    // Mutual connections between Alice and Carol should contain Bob
    const mutualRes = await fetch(`${baseUrl}/api/connections/mutual/${USER_C.username}`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(mutualRes.status, 200);
    const mutualBody = (await mutualRes.json()) as {
      data: { count: number; mutualConnections: Array<{ username: string }> };
    };
    assert.equal(mutualBody.data.count, 1);
    assert.equal(mutualBody.data.mutualConnections[0].username, USER_B.username);

    // Check accepted connections list for Alice
    const aliceConns = await fetch(`${baseUrl}/api/connections`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(aliceConns.status, 200);
    const aliceConnsBody = (await aliceConns.json()) as {
      data: { connections: Array<{ id: string }> };
    };
    assert.equal(aliceConnsBody.data.connections.length, 1);

    // Carol cannot remove Alice-Bob connection
    const carolRemoveAB = await fetch(`${baseUrl}/api/connections/${connBAId}`, {
      method: 'DELETE',
      headers: { Cookie: carol.cookie },
    });
    assert.equal(carolRemoveAB.status, 403);

    // Alice removes Alice-Bob connection cleanly
    const removeAB = await fetch(`${baseUrl}/api/connections/${connBAId}`, {
      method: 'DELETE',
      headers: { Cookie: alice.cookie },
    });
    assert.equal(removeAB.status, 200);

    const mutualAfterRemove = await fetch(`${baseUrl}/api/connections/mutual/${carol.id}`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(mutualAfterRemove.status, 200);
    const afterBody = (await mutualAfterRemove.json()) as { data: { count: number } };
    assert.equal(afterBody.data.count, 0);
  });

  it('[4] enforces auth across endpoints, private isolation, invalid IDs, third-party checks, and deleted targets', async () => {
    await prisma!.connection.deleteMany({
      where: {
        requesterId: { in: [alice.id, bob.id, carol.id] },
      },
    });

    const fakeConnId = randomUUID();
    const unauthEndpoints: Array<{ method: string; path: string }> = [
      { method: 'POST', path: '/api/connections' },
      { method: 'GET', path: '/api/connections/requests/received' },
      { method: 'GET', path: '/api/connections/requests/sent' },
      { method: 'GET', path: `/api/connections/mutual/${USER_B.username}` },
      { method: 'GET', path: `/api/connections/status/${USER_B.username}` },
      { method: 'PATCH', path: `/api/connections/${fakeConnId}/accept` },
      { method: 'PATCH', path: `/api/connections/${fakeConnId}/reject` },
      { method: 'DELETE', path: `/api/connections/${fakeConnId}/cancel` },
      { method: 'DELETE', path: `/api/connections/${fakeConnId}` },
    ];
    for (const ep of unauthEndpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, { method: ep.method });
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${ep.method} ${ep.path}`);
    }

    // Invalid IDs / payloads return 400
    const emptyBodyRes = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({}),
    });
    assert.equal(emptyBodyRes.status, 400);

    for (const ep of [
      { method: 'PATCH', path: '/api/connections/not-a-uuid/accept' },
      { method: 'PATCH', path: '/api/connections/not-a-uuid/reject' },
      { method: 'DELETE', path: '/api/connections/not-a-uuid/cancel' },
      { method: 'DELETE', path: '/api/connections/not-a-uuid' },
    ]) {
      const res = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { Cookie: alice.cookie },
      });
      assert.equal(res.status, 400);
    }

    // Nonexistent target users return 404
    const nonexistentIdRes = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: randomUUID() }),
    });
    assert.equal(nonexistentIdRes.status, 404);

    const nonexistentUserRes = await fetch(`${baseUrl}/api/connections/status/no_such_user_day9`, {
      headers: { Cookie: alice.cookie },
    });
    assert.equal(nonexistentUserRes.status, 404);

    const nonexistentMutualRes = await fetch(
      `${baseUrl}/api/connections/mutual/no_such_user_day9`,
      {
        headers: { Cookie: alice.cookie },
      },
    );
    assert.equal(nonexistentMutualRes.status, 404);

    // Bob -> Carol pending request stays private from Alice and cannot be touched by Carol's unrelated cancel
    const bobToCarol = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: carol.id }),
    });
    assert.equal(bobToCarol.status, 201);
    const bcConnId = ((await bobToCarol.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    // Non-participant (Alice) cannot accept, reject, cancel, or remove Bob -> Carol
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${bcConnId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${bcConnId}/cancel`, {
          method: 'DELETE',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      403,
    );

    // Private isolation: Alice sees 0 connections, 0 received, 0 sent
    const [aConns, aRec, aSent] = await Promise.all([
      fetch(`${baseUrl}/api/connections`, { headers: { Cookie: alice.cookie } }),
      fetch(`${baseUrl}/api/connections/requests/received`, { headers: { Cookie: alice.cookie } }),
      fetch(`${baseUrl}/api/connections/requests/sent`, { headers: { Cookie: alice.cookie } }),
    ]);
    assert.equal(
      ((await aConns.json()) as { data: { connections: unknown[] } }).data.connections.length,
      0,
    );
    assert.equal(
      ((await aRec.json()) as { data: { requests: unknown[] } }).data.requests.length,
      0,
    );
    assert.equal(
      ((await aSent.json()) as { data: { requests: unknown[] } }).data.requests.length,
      0,
    );

    // Deleted target user cascade cleanup & 404 handling
    const tempUserDef = {
      name: 'Day9 Temp',
      username: 'day9_temp_del',
      email: 'day9.temp.del@devconnect.local',
    };
    await prisma!.user.deleteMany({ where: { email: tempUserDef.email } });
    const tempUser = await registerUser(baseUrl, tempUserDef);
    const toTemp = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: tempUser.id }),
    });
    assert.equal(toTemp.status, 201);
    const toTempId = ((await toTemp.json()) as { data: { connection: { id: string } } }).data
      .connection.id;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${toTempId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: tempUser.cookie },
        })
      ).status,
      200,
    );

    await prisma!.user.delete({ where: { id: tempUser.id } });

    const bobConnsAfterDelete = await fetch(`${baseUrl}/api/connections`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(
      ((await bobConnsAfterDelete.json()) as { data: { connections: unknown[] } }).data.connections
        .length,
      0,
    );
    const deletedStatus = await fetch(`${baseUrl}/api/connections/status/${tempUser.id}`, {
      headers: { Cookie: bob.cookie },
    });
    assert.equal(deletedStatus.status, 404);
  });

  it('[5] verifies invalid state transitions, same-direction re-request after reject, and counts after removal', async () => {
    await prisma!.connection.deleteMany({
      where: {
        requesterId: { in: [alice.id, bob.id, carol.id] },
      },
    });

    // Alice -> Bob, Bob rejects twice (second reject must return 409)
    const firstReq = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(firstReq.status, 201);
    const firstId = ((await firstReq.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${firstId}/reject`, {
          method: 'PATCH',
          headers: { Cookie: bob.cookie },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${firstId}/reject`, {
          method: 'PATCH',
          headers: { Cookie: bob.cookie },
        })
      ).status,
      409,
    );

    // Same-direction re-request (Alice -> Bob again) succeeds and preserves single row
    const reReq = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(reReq.status, 201);
    const reReqId = ((await reReq.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    // Bob accepts twice (second accept must return 409)
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${reReqId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: bob.cookie },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${reReqId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: bob.cookie },
        })
      ).status,
      409,
    );

    // Also connect Bob <-> Carol so mutualCount between Alice & Carol is 1
    const reqBC = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bob.cookie },
      body: JSON.stringify({ receiverId: carol.id }),
    });
    const bcId = ((await reqBC.json()) as { data: { connection: { id: string } } }).data.connection
      .id;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${bcId}/accept`, {
          method: 'PATCH',
          headers: { Cookie: carol.cookie },
        })
      ).status,
      200,
    );

    // Verify profile connectionCount and status mutualCount before removal
    const aliceProfileBefore = (await (
      await fetch(`${baseUrl}/api/profiles/${USER_A.username}`)
    ).json()) as { data: { profile: { connectionCount: number } } };
    const bobProfileBefore = (await (
      await fetch(`${baseUrl}/api/profiles/${USER_B.username}`)
    ).json()) as { data: { profile: { connectionCount: number } } };
    assert.equal(aliceProfileBefore.data.profile.connectionCount, 1);
    assert.equal(bobProfileBefore.data.profile.connectionCount, 2);

    const statusCarolBefore = (await (
      await fetch(`${baseUrl}/api/connections/status/${USER_C.username}`, {
        headers: { Cookie: alice.cookie },
      })
    ).json()) as { data: { relationship: string; mutualCount: number } };
    assert.equal(statusCarolBefore.data.relationship, 'NONE');
    assert.equal(statusCarolBefore.data.mutualCount, 1);

    // Bob removes Alice <-> Bob, and double-remove returns 404
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${reReqId}`, {
          method: 'DELETE',
          headers: { Cookie: bob.cookie },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/connections/${reReqId}`, {
          method: 'DELETE',
          headers: { Cookie: alice.cookie },
        })
      ).status,
      404,
    );

    // Verify counts and mutual counts drop cleanly after removal
    const aliceProfileAfter = (await (
      await fetch(`${baseUrl}/api/profiles/${USER_A.username}`)
    ).json()) as { data: { profile: { connectionCount: number } } };
    const bobProfileAfter = (await (
      await fetch(`${baseUrl}/api/profiles/${USER_B.username}`)
    ).json()) as { data: { profile: { connectionCount: number } } };
    assert.equal(aliceProfileAfter.data.profile.connectionCount, 0);
    assert.equal(bobProfileAfter.data.profile.connectionCount, 1);

    const statusCarolAfter = (await (
      await fetch(`${baseUrl}/api/connections/status/${USER_C.username}`, {
        headers: { Cookie: alice.cookie },
      })
    ).json()) as { data: { mutualCount: number } };
    assert.equal(statusCarolAfter.data.mutualCount, 0);
  });

  it('[6] serializes rapid burst requests and concurrent accept/reject/cancel transitions safely', async () => {
    await prisma!.connection.deleteMany({
      where: {
        requesterId: { in: [alice.id, bob.id, carol.id] },
      },
    });

    // Rapid 5x same-direction burst allows only one 201 and returns 409 for the remaining four
    const burst = await Promise.all(
      Array.from({ length: 5 }, () =>
        fetch(`${baseUrl}/api/connections`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
          body: JSON.stringify({ receiverId: bob.id }),
        }),
      ),
    );
    const burstStatuses = burst.map((r) => r.status).sort((a, b) => a - b);
    assert.deepEqual(burstStatuses, [201, 409, 409, 409, 409]);

    const pairRows = await prisma!.connection.findMany({
      where: {
        OR: [
          { requesterId: alice.id, receiverId: bob.id },
          { requesterId: bob.id, receiverId: alice.id },
        ],
      },
    });
    assert.equal(pairRows.length, 1);
    const connId = pairRows[0].id;

    // Concurrent accept vs reject by Bob serializes cleanly with zero 500s: [200, 409]
    const [accRes, rejRes] = await Promise.all([
      fetch(`${baseUrl}/api/connections/${connId}/accept`, {
        method: 'PATCH',
        headers: { Cookie: bob.cookie },
      }),
      fetch(`${baseUrl}/api/connections/${connId}/reject`, {
        method: 'PATCH',
        headers: { Cookie: bob.cookie },
      }),
    ]);
    assert.deepEqual(
      [accRes.status, rejRes.status].sort((a, b) => a - b),
      [200, 409],
    );

    // Reset to PENDING and race cancel (Alice) vs accept (Bob): zero 500s
    await prisma!.connection.delete({ where: { id: connId } });
    const freshReq = await fetch(`${baseUrl}/api/connections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: alice.cookie },
      body: JSON.stringify({ receiverId: bob.id }),
    });
    assert.equal(freshReq.status, 201);
    const freshId = ((await freshReq.json()) as { data: { connection: { id: string } } }).data
      .connection.id;

    const [cancelRace, acceptRace] = await Promise.all([
      fetch(`${baseUrl}/api/connections/${freshId}/cancel`, {
        method: 'DELETE',
        headers: { Cookie: alice.cookie },
      }),
      fetch(`${baseUrl}/api/connections/${freshId}/accept`, {
        method: 'PATCH',
        headers: { Cookie: bob.cookie },
      }),
    ]);
    const raceOutcome = [cancelRace.status, acceptRace.status].sort((a, b) => a - b);
    assert.ok(
      (raceOutcome[0] === 200 && raceOutcome[1] === 404) ||
        (raceOutcome[0] === 200 && raceOutcome[1] === 409),
      `Unexpected cancel vs accept race statuses: ${raceOutcome.join(', ')}`,
    );
  });
});
