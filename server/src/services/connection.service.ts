import type {
  ConnectionDto,
  ConnectionStatusPayload,
  ConnectionUserDto,
  MutualConnectionsPayload,
  NotificationRealtimePayload,
  RelationshipState,
} from '@devconnect/shared';
import { z } from 'zod';
import { ConnectionStatus, NotificationType, type Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { emitNewNotification } from '../lib/socket.js';
import { AppError } from '../utils/errors.js';
import type { ValidatedSendConnectionInput } from '../validators/connection.validator.js';
import { createNotificationInTx } from './notification.service.js';

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  bio: true,
  location: true,
} as const;

const uuidSchema = z.string().uuid();

type ConnectionRowWithUsers = {
  id: string;
  requesterId: string;
  receiverId: string;
  status: ConnectionStatus;
  createdAt: Date;
  updatedAt: Date;
  requester: ConnectionUserDto;
  receiver: ConnectionUserDto;
};

function mapConnectionForViewer(row: ConnectionRowWithUsers, viewerUserId: string): ConnectionDto {
  const peer = row.requesterId === viewerUserId ? row.receiver : row.requester;
  return {
    id: row.id,
    requesterId: row.requesterId,
    receiverId: row.receiverId,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    user: peer,
  };
}

async function resolveTargetUser(input: {
  receiverId?: string;
  username?: string;
  target?: string;
}) {
  const prisma = requireDatabase();

  if (input.receiverId) {
    const user = await prisma.user.findUnique({
      where: { id: input.receiverId },
      select: USER_SUMMARY_SELECT,
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Target developer not found');
    }
    return user;
  }

  if (input.username) {
    const user = await prisma.user.findFirst({
      where: { username: { equals: input.username, mode: 'insensitive' } },
      select: USER_SUMMARY_SELECT,
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', `Developer "@${input.username}" not found`);
    }
    return user;
  }

  const target = input.target?.trim() ?? '';
  const isUuid = uuidSchema.safeParse(target).success;
  const user = await prisma.user.findFirst({
    where: isUuid
      ? { OR: [{ id: target }, { username: { equals: target, mode: 'insensitive' } }] }
      : { username: { equals: target, mode: 'insensitive' } },
    select: USER_SUMMARY_SELECT,
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Target developer not found');
  }

  return user;
}

async function getAcceptedPeerIds(userId: string): Promise<Set<string>> {
  const prisma = requireDatabase();
  const rows = await prisma.connection.findMany({
    where: {
      status: ConnectionStatus.ACCEPTED,
      OR: [{ requesterId: userId }, { receiverId: userId }],
    },
    select: {
      requesterId: true,
      receiverId: true,
    },
  });

  const peerIds = new Set<string>();
  for (const row of rows) {
    peerIds.add(row.requesterId === userId ? row.receiverId : row.requesterId);
  }
  return peerIds;
}

export async function sendConnectionRequest(
  requesterId: string,
  input: ValidatedSendConnectionInput,
): Promise<ConnectionDto> {
  const prisma = requireDatabase();
  const targetUser = await resolveTargetUser(input);
  const receiverId = targetUser.id;

  if (requesterId === receiverId) {
    throw new AppError(
      400,
      'SELF_CONNECTION_NOT_ALLOWED',
      'You cannot send a connection request to yourself',
    );
  }

  const [firstId, secondId] = [requesterId, receiverId].sort();

  const result = await prisma.$transaction(async (tx) => {
    // Serialize concurrent A->B and B->A connection mutations cleanly on the sorted user pair.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${firstId}), hashtext(${secondId}))`;

    const existing = await tx.connection.findFirst({
      where: {
        OR: [
          { requesterId, receiverId },
          { requesterId: receiverId, receiverId: requesterId },
        ],
      },
      include: {
        requester: { select: USER_SUMMARY_SELECT },
        receiver: { select: USER_SUMMARY_SELECT },
      },
    });

    let connectionRow: ConnectionRowWithUsers;

    if (existing) {
      if (existing.status === ConnectionStatus.ACCEPTED) {
        throw new AppError(
          409,
          'ALREADY_CONNECTED',
          'You are already connected with this developer',
        );
      }
      if (existing.status === ConnectionStatus.PENDING) {
        if (existing.requesterId === requesterId) {
          throw new AppError(409, 'CONNECTION_ALREADY_PENDING', 'Connection request already sent');
        }
        throw new AppError(
          409,
          'INCOMING_REQUEST_EXISTS',
          'This developer has already sent you a connection request',
        );
      }

      // Re-opening after a previous REJECTED request preserves single-row pair uniqueness.
      connectionRow = await tx.connection.update({
        where: { id: existing.id },
        data: {
          requesterId,
          receiverId,
          status: ConnectionStatus.PENDING,
        },
        include: {
          requester: { select: USER_SUMMARY_SELECT },
          receiver: { select: USER_SUMMARY_SELECT },
        },
      });
    } else {
      connectionRow = await tx.connection.create({
        data: {
          requesterId,
          receiverId,
          status: ConnectionStatus.PENDING,
        },
        include: {
          requester: { select: USER_SUMMARY_SELECT },
          receiver: { select: USER_SUMMARY_SELECT },
        },
      });
    }

    const notificationPayload: NotificationRealtimePayload = await createNotificationInTx(tx, {
      recipientId: receiverId,
      actorId: requesterId,
      type: NotificationType.CONNECTION_REQUEST,
      message: `${connectionRow.requester.name} sent you a connection request.`,
    });

    return { connectionRow, notificationPayload };
  });

  emitNewNotification(receiverId, result.notificationPayload);
  return mapConnectionForViewer(result.connectionRow, requesterId);
}

async function lockAndFindConnection(tx: Prisma.TransactionClient, connectionId: string) {
  // Lock the connection row so concurrent accept/reject/cancel/remove calls serialize safely.
  await tx.$executeRaw`SELECT 1 FROM "Connection" WHERE "id" = ${connectionId} FOR UPDATE`;
  return tx.connection.findUnique({
    where: { id: connectionId },
    select: { id: true, requesterId: true, receiverId: true, status: true },
  });
}

export async function acceptConnectionRequest(
  currentUserId: string,
  connectionId: string,
): Promise<ConnectionDto> {
  const prisma = requireDatabase();

  const result = await prisma.$transaction(async (tx) => {
    const existing = await lockAndFindConnection(tx, connectionId);

    if (!existing) {
      throw new AppError(404, 'CONNECTION_NOT_FOUND', 'Connection request not found');
    }
    if (existing.receiverId !== currentUserId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only the recipient of a connection request can accept it',
      );
    }
    if (existing.status !== ConnectionStatus.PENDING) {
      throw new AppError(
        409,
        'INVALID_CONNECTION_STATUS',
        `Cannot accept a connection request in ${existing.status} state`,
      );
    }

    const updatedRow = await tx.connection.update({
      where: { id: connectionId },
      data: { status: ConnectionStatus.ACCEPTED },
      include: {
        requester: { select: USER_SUMMARY_SELECT },
        receiver: { select: USER_SUMMARY_SELECT },
      },
    });

    const notificationPayload: NotificationRealtimePayload = await createNotificationInTx(tx, {
      recipientId: updatedRow.requesterId,
      actorId: currentUserId,
      type: NotificationType.CONNECTION_ACCEPTED,
      message: `${updatedRow.receiver.name} accepted your connection request.`,
    });

    return { updatedRow, notificationPayload };
  });

  emitNewNotification(result.updatedRow.requesterId, result.notificationPayload);
  return mapConnectionForViewer(result.updatedRow, currentUserId);
}

export async function rejectConnectionRequest(
  currentUserId: string,
  connectionId: string,
): Promise<ConnectionDto> {
  const prisma = requireDatabase();

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await lockAndFindConnection(tx, connectionId);

    if (!existing) {
      throw new AppError(404, 'CONNECTION_NOT_FOUND', 'Connection request not found');
    }
    if (existing.receiverId !== currentUserId) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only the recipient of a connection request can reject it',
      );
    }
    if (existing.status !== ConnectionStatus.PENDING) {
      throw new AppError(
        409,
        'INVALID_CONNECTION_STATUS',
        `Cannot reject a connection request in ${existing.status} state`,
      );
    }

    return tx.connection.update({
      where: { id: connectionId },
      data: { status: ConnectionStatus.REJECTED },
      include: {
        requester: { select: USER_SUMMARY_SELECT },
        receiver: { select: USER_SUMMARY_SELECT },
      },
    });
  });

  return mapConnectionForViewer(updated, currentUserId);
}

export async function cancelPendingRequest(
  currentUserId: string,
  connectionId: string,
): Promise<void> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const existing = await lockAndFindConnection(tx, connectionId);

    if (!existing) {
      throw new AppError(404, 'CONNECTION_NOT_FOUND', 'Connection request not found');
    }
    if (existing.requesterId !== currentUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the sender of a pending request can cancel it');
    }
    if (existing.status !== ConnectionStatus.PENDING) {
      throw new AppError(
        409,
        'INVALID_CONNECTION_STATUS',
        `Cannot cancel a request in ${existing.status} state`,
      );
    }

    await tx.connection.delete({ where: { id: connectionId } });
  });
}

export async function removeConnection(currentUserId: string, connectionId: string): Promise<void> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const existing = await lockAndFindConnection(tx, connectionId);

    if (!existing) {
      throw new AppError(404, 'CONNECTION_NOT_FOUND', 'Connection not found');
    }
    if (existing.requesterId !== currentUserId && existing.receiverId !== currentUserId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only remove your own connections');
    }
    if (existing.status !== ConnectionStatus.ACCEPTED) {
      throw new AppError(
        409,
        'INVALID_CONNECTION_STATUS',
        `Only accepted connections can be removed (current status: ${existing.status})`,
      );
    }

    await tx.connection.delete({ where: { id: connectionId } });
  });
}

export async function getReceivedRequests(currentUserId: string): Promise<ConnectionDto[]> {
  const prisma = requireDatabase();

  const rows = await prisma.connection.findMany({
    where: {
      receiverId: currentUserId,
      status: ConnectionStatus.PENDING,
    },
    include: {
      requester: { select: USER_SUMMARY_SELECT },
      receiver: { select: USER_SUMMARY_SELECT },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((row) => mapConnectionForViewer(row, currentUserId));
}

export async function getSentRequests(currentUserId: string): Promise<ConnectionDto[]> {
  const prisma = requireDatabase();

  const rows = await prisma.connection.findMany({
    where: {
      requesterId: currentUserId,
      status: ConnectionStatus.PENDING,
    },
    include: {
      requester: { select: USER_SUMMARY_SELECT },
      receiver: { select: USER_SUMMARY_SELECT },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((row) => mapConnectionForViewer(row, currentUserId));
}

export async function getAcceptedConnections(currentUserId: string): Promise<ConnectionDto[]> {
  const prisma = requireDatabase();

  const rows = await prisma.connection.findMany({
    where: {
      status: ConnectionStatus.ACCEPTED,
      OR: [{ requesterId: currentUserId }, { receiverId: currentUserId }],
    },
    include: {
      requester: { select: USER_SUMMARY_SELECT },
      receiver: { select: USER_SUMMARY_SELECT },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return rows.map((row) => mapConnectionForViewer(row, currentUserId));
}

export async function getMutualConnections(
  currentUserId: string,
  targetIdentifier: string,
): Promise<MutualConnectionsPayload> {
  const prisma = requireDatabase();
  const targetUser = await resolveTargetUser({ target: targetIdentifier });

  if (targetUser.id === currentUserId) {
    return {
      targetUserId: targetUser.id,
      mutualConnections: [],
      count: 0,
    };
  }

  const [viewerPeers, targetPeers] = await Promise.all([
    getAcceptedPeerIds(currentUserId),
    getAcceptedPeerIds(targetUser.id),
  ]);

  const mutualIds = Array.from(viewerPeers).filter(
    (peerId) => peerId !== currentUserId && peerId !== targetUser.id && targetPeers.has(peerId),
  );

  if (mutualIds.length === 0) {
    return {
      targetUserId: targetUser.id,
      mutualConnections: [],
      count: 0,
    };
  }

  const mutualConnections = await prisma.user.findMany({
    where: { id: { in: mutualIds } },
    select: USER_SUMMARY_SELECT,
    orderBy: { name: 'asc' },
  });

  return {
    targetUserId: targetUser.id,
    mutualConnections,
    count: mutualConnections.length,
  };
}

export async function getConnectionStatusWithTarget(
  currentUserId: string,
  targetIdentifier: string,
): Promise<ConnectionStatusPayload> {
  const prisma = requireDatabase();
  const targetUser = await resolveTargetUser({ target: targetIdentifier });

  if (targetUser.id === currentUserId) {
    return {
      targetUserId: targetUser.id,
      relationship: 'SELF',
      connectionId: null,
      mutualCount: 0,
    };
  }

  const [existing, viewerPeers, targetPeers] = await Promise.all([
    prisma.connection.findFirst({
      where: {
        OR: [
          { requesterId: currentUserId, receiverId: targetUser.id },
          { requesterId: targetUser.id, receiverId: currentUserId },
        ],
      },
      select: { id: true, requesterId: true, status: true },
    }),
    getAcceptedPeerIds(currentUserId),
    getAcceptedPeerIds(targetUser.id),
  ]);

  let mutualCount = 0;
  for (const peerId of viewerPeers) {
    if (peerId !== targetUser.id && targetPeers.has(peerId)) {
      mutualCount += 1;
    }
  }

  let relationship: RelationshipState = 'NONE';
  let connectionId: string | null = null;

  if (existing) {
    if (existing.status === ConnectionStatus.ACCEPTED) {
      relationship = 'ACCEPTED';
      connectionId = existing.id;
    } else if (existing.status === ConnectionStatus.PENDING) {
      relationship = existing.requesterId === currentUserId ? 'PENDING_SENT' : 'PENDING_RECEIVED';
      connectionId = existing.id;
    }
  }

  return {
    targetUserId: targetUser.id,
    relationship,
    connectionId,
    mutualCount,
  };
}
