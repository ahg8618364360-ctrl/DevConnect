import type {
  CreateEndorsementPayload,
  DeveloperEndorsementsPayload,
  DeveloperSkillEndorsementSummaryDto,
  EndorsementDto,
  PopularSkillDto,
  SkillEndorsementsPayload,
} from '@devconnect/shared';
import { z } from 'zod';
import { ConnectionStatus, NotificationType, Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { emitNewNotification } from '../lib/socket.js';
import { AppError } from '../utils/errors.js';
import { createNotificationInTx } from './notification.service.js';

const ENDORSER_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
} as const;

const uuidSchema = z.string().uuid();

type EndorsementRowWithRelations = {
  id: string;
  skillId: string;
  endorsedByUserId: string;
  createdAt: Date;
  skill: { name: string };
  endorsedBy: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
  };
};

function mapEndorsement(row: EndorsementRowWithRelations): EndorsementDto {
  return {
    id: row.id,
    skillId: row.skillId,
    skillName: row.skill.name,
    endorsedByUserId: row.endorsedByUserId,
    createdAt: row.createdAt.toISOString(),
    endorsedBy: row.endorsedBy,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function resolveDeveloperByTarget(targetIdentifier: string) {
  const prisma = requireDatabase();
  const target = targetIdentifier.trim();
  const isUuid = uuidSchema.safeParse(target).success;

  const user = await prisma.user.findFirst({
    where: isUuid
      ? { OR: [{ id: target }, { username: { equals: target, mode: 'insensitive' } }] }
      : { username: { equals: target, mode: 'insensitive' } },
    select: { id: true, username: true },
  });

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Developer not found');
  }

  return user;
}

export async function endorseSkill(
  currentUserId: string,
  skillId: string,
): Promise<CreateEndorsementPayload> {
  const prisma = requireDatabase();

  const result = await prisma.$transaction(async (tx) => {
    // Serialize concurrent endorsements or deletion of the target skill row.
    await tx.$executeRaw`SELECT 1 FROM "Skill" WHERE "id" = ${skillId} FOR UPDATE`;

    const skill = await tx.skill.findUnique({
      where: { id: skillId },
      select: { id: true, userId: true, name: true },
    });

    if (!skill) {
      throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
    }

    if (skill.userId === currentUserId) {
      throw new AppError(400, 'SELF_ENDORSEMENT_NOT_ALLOWED', 'You cannot endorse your own skill');
    }

    const acceptedConnection = await tx.connection.findFirst({
      where: {
        status: ConnectionStatus.ACCEPTED,
        OR: [
          { requesterId: currentUserId, receiverId: skill.userId },
          { requesterId: skill.userId, receiverId: currentUserId },
        ],
      },
      select: { id: true },
    });

    if (!acceptedConnection) {
      throw new AppError(
        403,
        'CONNECTION_REQUIRED',
        'Only connected developers can endorse each other',
      );
    }

    const existing = await tx.endorsement.findUnique({
      where: {
        skillId_endorsedByUserId: {
          skillId,
          endorsedByUserId: currentUserId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new AppError(409, 'ALREADY_ENDORSED', 'You have already endorsed this skill');
    }

    try {
      const created = await tx.endorsement.create({
        data: {
          skillId,
          endorsedByUserId: currentUserId,
        },
        include: {
          skill: { select: { name: true } },
          endorsedBy: { select: ENDORSER_SELECT },
        },
      });

      const endorsementCount = await tx.endorsement.count({ where: { skillId } });
      const notificationPayload = await createNotificationInTx(tx, {
        recipientId: skill.userId,
        actorId: currentUserId,
        type: NotificationType.SKILL_ENDORSED,
        message: `${created.endorsedBy.name} endorsed your ${skill.name} skill.`,
      });

      return {
        recipientId: skill.userId,
        payload: {
          endorsement: mapEndorsement(created),
          endorsementCount,
        },
        notificationPayload,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'ALREADY_ENDORSED', 'You have already endorsed this skill');
      }
      throw error;
    }
  });

  emitNewNotification(result.recipientId, result.notificationPayload);
  return result.payload;
}

export async function removeEndorsement(
  currentUserId: string,
  endorsementId: string,
): Promise<{ skillId: string; endorsementCount: number }> {
  const prisma = requireDatabase();

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Endorsement" WHERE "id" = ${endorsementId} FOR UPDATE`;

    const existing = await tx.endorsement.findUnique({
      where: { id: endorsementId },
      select: { id: true, skillId: true, endorsedByUserId: true },
    });

    if (!existing) {
      throw new AppError(404, 'ENDORSEMENT_NOT_FOUND', 'Endorsement not found');
    }

    if (existing.endorsedByUserId !== currentUserId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only remove your own endorsements');
    }

    await tx.endorsement.delete({ where: { id: endorsementId } });
    const endorsementCount = await tx.endorsement.count({ where: { skillId: existing.skillId } });

    return {
      skillId: existing.skillId,
      endorsementCount,
    };
  });
}

export async function getSkillEndorsements(
  skillId: string,
  viewerUserId?: string,
): Promise<SkillEndorsementsPayload> {
  const prisma = requireDatabase();

  const skill = await prisma.skill.findUnique({
    where: { id: skillId },
    select: {
      id: true,
      name: true,
      userId: true,
      endorsements: {
        include: {
          skill: { select: { name: true } },
          endorsedBy: { select: ENDORSER_SELECT },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!skill) {
    throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }

  const viewerEndorsement = viewerUserId
    ? skill.endorsements.find((row) => row.endorsedByUserId === viewerUserId)
    : undefined;

  return {
    skillId: skill.id,
    skillName: skill.name,
    ownerId: skill.userId,
    endorsementCount: skill.endorsements.length,
    viewerHasEndorsed: Boolean(viewerEndorsement),
    viewerEndorsementId: viewerEndorsement?.id ?? null,
    endorsements: skill.endorsements.map(mapEndorsement),
  };
}

export async function getDeveloperEndorsements(
  targetIdentifier: string,
  viewerUserId?: string,
): Promise<DeveloperEndorsementsPayload> {
  const prisma = requireDatabase();
  const developer = await resolveDeveloperByTarget(targetIdentifier);

  const [skillRows, acceptedConnection] = await Promise.all([
    prisma.skill.findMany({
      where: { userId: developer.id },
      select: {
        id: true,
        name: true,
        endorsements: {
          include: {
            skill: { select: { name: true } },
            endorsedBy: { select: ENDORSER_SELECT },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    }),
    viewerUserId && viewerUserId !== developer.id
      ? prisma.connection.findFirst({
          where: {
            status: ConnectionStatus.ACCEPTED,
            OR: [
              { requesterId: viewerUserId, receiverId: developer.id },
              { requesterId: developer.id, receiverId: viewerUserId },
            ],
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const skillSummaries: DeveloperSkillEndorsementSummaryDto[] = skillRows.map((skill) => {
    const viewerEndorsement = viewerUserId
      ? skill.endorsements.find((row) => row.endorsedByUserId === viewerUserId)
      : undefined;

    return {
      skillId: skill.id,
      name: skill.name,
      endorsementCount: skill.endorsements.length,
      viewerHasEndorsed: Boolean(viewerEndorsement),
      viewerEndorsementId: viewerEndorsement?.id ?? null,
    };
  });

  skillSummaries.sort(
    (a, b) => b.endorsementCount - a.endorsementCount || a.name.localeCompare(b.name),
  );

  const topSkills = skillSummaries.filter((skill) => skill.endorsementCount > 0).slice(0, 3);
  const allEndorsements = skillRows
    .flatMap((skill) => skill.endorsements.map(mapEndorsement))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    developerId: developer.id,
    username: developer.username,
    totalEndorsements: allEndorsements.length,
    canEndorse: Boolean(acceptedConnection),
    topSkills,
    skills: skillSummaries,
    endorsements: allEndorsements,
  };
}

export async function getPopularSkills(limit = 8): Promise<PopularSkillDto[]> {
  const prisma = requireDatabase();

  const skillRows = await prisma.skill.findMany({
    select: {
      name: true,
      userId: true,
      _count: { select: { endorsements: true } },
    },
  });

  const grouped = new Map<
    string,
    {
      displayName: string;
      userIds: Set<string>;
      endorsementCount: number;
    }
  >();

  for (const row of skillRows) {
    const trimmed = row.name.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const existing = grouped.get(key);

    if (!existing) {
      grouped.set(key, {
        displayName: trimmed,
        userIds: new Set([row.userId]),
        endorsementCount: row._count.endorsements,
      });
    } else {
      existing.userIds.add(row.userId);
      existing.endorsementCount += row._count.endorsements;
    }
  }

  return Array.from(grouped.values())
    .map((entry) => ({
      name: entry.displayName,
      developerCount: entry.userIds.size,
      endorsementCount: entry.endorsementCount,
    }))
    .sort(
      (a, b) =>
        b.endorsementCount - a.endorsementCount ||
        b.developerCount - a.developerCount ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}
