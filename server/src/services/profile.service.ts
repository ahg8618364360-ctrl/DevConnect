import type { MyProfile, ProjectDto, PublicProfile, SkillDto } from '@devconnect/shared';
import { Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import type { ValidatedUpdateProfileInput } from '../validators/profile.validator.js';

const SKILL_SELECT = {
  id: true,
  userId: true,
  name: true,
  _count: { select: { endorsements: true } },
} as const;

const PROJECT_SELECT = {
  id: true,
  userId: true,
  title: true,
  description: true,
  techStack: true,
  githubUrl: true,
  liveUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

const PUBLIC_PROFILE_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  bio: true,
  location: true,
  githubUrl: true,
  linkedinUrl: true,
  portfolioUrl: true,
  createdAt: true,
  skills: {
    select: SKILL_SELECT,
    orderBy: { name: 'asc' as const },
  },
  projects: {
    select: PROJECT_SELECT,
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

const MY_PROFILE_SELECT = {
  ...PUBLIC_PROFILE_SELECT,
  email: true,
  updatedAt: true,
} as const;

function mapSkill(row: {
  id: string;
  userId: string;
  name: string;
  _count: { endorsements: number };
}): SkillDto {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    endorsementCount: row._count.endorsements,
  };
}

export function mapProject(row: {
  id: string;
  userId: string;
  title: string;
  description: string;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  user?: { id: string; name: string; username: string; avatar: string | null };
}): ProjectDto {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    description: row.description,
    techStack: row.techStack,
    githubUrl: row.githubUrl,
    liveUrl: row.liveUrl,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.user ? { author: row.user } : {}),
  };
}

function mapMyProfile(
  row: Prisma.UserGetPayload<{ select: typeof MY_PROFILE_SELECT }>,
  connectionCount: number,
): MyProfile {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    avatar: row.avatar,
    bio: row.bio,
    location: row.location,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    connectionCount,
    skills: row.skills.map(mapSkill),
    projects: row.projects.map(mapProject),
  };
}

async function countAcceptedConnections(userId: string): Promise<number> {
  const prisma = requireDatabase();
  return prisma.connection.count({
    where: {
      status: 'ACCEPTED',
      OR: [{ requesterId: userId }, { receiverId: userId }],
    },
  });
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function getMyProfile(userId: string): Promise<MyProfile> {
  const prisma = requireDatabase();
  const [user, connectionCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: MY_PROFILE_SELECT,
    }),
    countAcceptedConnections(userId),
  ]);

  if (!user) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', 'User profile not found');
  }

  return mapMyProfile(user, connectionCount);
}

export async function getPublicProfileByUsername(username: string): Promise<PublicProfile> {
  const prisma = requireDatabase();
  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: PUBLIC_PROFILE_SELECT,
  });

  if (!user) {
    throw new AppError(404, 'PROFILE_NOT_FOUND', `Developer "${username}" not found`);
  }

  const connectionCount = await countAcceptedConnections(user.id);

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    bio: user.bio,
    location: user.location,
    githubUrl: user.githubUrl,
    linkedinUrl: user.linkedinUrl,
    portfolioUrl: user.portfolioUrl,
    createdAt: user.createdAt.toISOString(),
    connectionCount,
    skills: user.skills.map(mapSkill),
    projects: user.projects.map(mapProject),
  };
}

export async function updateMyProfile(
  userId: string,
  input: ValidatedUpdateProfileInput,
): Promise<MyProfile> {
  const prisma = requireDatabase();
  const [updated, connectionCount] = await Promise.all([
    prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.githubUrl !== undefined ? { githubUrl: input.githubUrl } : {}),
        ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl } : {}),
        ...(input.portfolioUrl !== undefined ? { portfolioUrl: input.portfolioUrl } : {}),
      },
      select: MY_PROFILE_SELECT,
    }),
    countAcceptedConnections(userId),
  ]);

  return mapMyProfile(updated, connectionCount);
}

export async function updateMyAvatar(userId: string, avatarUrl: string): Promise<MyProfile> {
  const prisma = requireDatabase();
  const [updated, connectionCount] = await Promise.all([
    prisma.user.update({
      where: { id: userId },
      data: { avatar: avatarUrl },
      select: MY_PROFILE_SELECT,
    }),
    countAcceptedConnections(userId),
  ]);

  return mapMyProfile(updated, connectionCount);
}

export async function addSkill(userId: string, name: string): Promise<SkillDto> {
  const prisma = requireDatabase();

  const duplicate = await prisma.skill.findFirst({
    where: { userId, name: { equals: name, mode: 'insensitive' } },
    select: { id: true },
  });
  if (duplicate) {
    throw new AppError(409, 'SKILL_EXISTS', `You have already added "${name}"`);
  }

  try {
    const created = await prisma.skill.create({
      data: { userId, name },
      select: SKILL_SELECT,
    });
    return mapSkill(created);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'SKILL_EXISTS', `You have already added "${name}"`);
    }
    throw error;
  }
}

export async function updateSkill(
  userId: string,
  skillId: string,
  name: string,
): Promise<SkillDto> {
  const prisma = requireDatabase();

  const existing = await prisma.skill.findUnique({
    where: { id: skillId },
    select: { id: true, userId: true },
  });
  if (!existing) {
    throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own skills');
  }

  const duplicate = await prisma.skill.findFirst({
    where: {
      userId,
      name: { equals: name, mode: 'insensitive' },
      id: { not: skillId },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new AppError(409, 'SKILL_EXISTS', `You already have a skill named "${name}"`);
  }

  try {
    const updated = await prisma.skill.update({
      where: { id: skillId },
      data: { name },
      select: SKILL_SELECT,
    });
    return mapSkill(updated);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'SKILL_EXISTS', `You already have a skill named "${name}"`);
    }
    throw error;
  }
}

export async function deleteSkill(userId: string, skillId: string): Promise<void> {
  const prisma = requireDatabase();

  const existing = await prisma.skill.findUnique({
    where: { id: skillId },
    select: { id: true, userId: true },
  });
  if (!existing) {
    throw new AppError(404, 'SKILL_NOT_FOUND', 'Skill not found');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own skills');
  }

  await prisma.skill.delete({ where: { id: skillId } });
}
