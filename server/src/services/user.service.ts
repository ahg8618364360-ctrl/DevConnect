import type {
  UserDiscoveryItemDto,
  UserDiscoveryPayload,
  UserDiscoverySort,
} from '@devconnect/shared';
import { Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import type { ValidatedUserDiscoveryQuery } from '../validators/user.validator.js';

const USER_DISCOVERY_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  bio: true,
  location: true,
  createdAt: true,
  skills: {
    select: {
      id: true,
      userId: true,
      name: true,
      _count: { select: { endorsements: true } },
    },
    orderBy: { name: 'asc' as const },
  },
  _count: {
    select: { projects: true },
  },
} as const;

function buildOrderBy(sort: UserDiscoverySort): Prisma.UserOrderByWithRelationInput[] {
  switch (sort) {
    case 'oldest':
      return [{ createdAt: 'asc' }, { name: 'asc' }];
    case 'name_asc':
      return [{ name: 'asc' }, { createdAt: 'desc' }];
    case 'name_desc':
      return [{ name: 'desc' }, { createdAt: 'desc' }];
    case 'newest':
    default:
      return [{ createdAt: 'desc' }, { name: 'asc' }];
  }
}

function mapUserDiscoveryItem(
  row: Prisma.UserGetPayload<{ select: typeof USER_DISCOVERY_SELECT }>,
): UserDiscoveryItemDto {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    avatar: row.avatar,
    bio: row.bio,
    location: row.location,
    createdAt: row.createdAt.toISOString(),
    skills: row.skills.map((skill) => ({
      id: skill.id,
      userId: skill.userId,
      name: skill.name,
      endorsementCount: skill._count.endorsements,
    })),
    projectCount: row._count.projects,
  };
}

export async function discoverUsers(
  query: ValidatedUserDiscoveryQuery,
): Promise<UserDiscoveryPayload> {
  const prisma = requireDatabase();

  const whereConditions: Prisma.UserWhereInput[] = [];

  if (query.q) {
    whereConditions.push({
      OR: [
        { name: { contains: query.q, mode: 'insensitive' } },
        { username: { contains: query.q, mode: 'insensitive' } },
      ],
    });
  }

  if (query.skill) {
    whereConditions.push({
      skills: {
        some: {
          name: { contains: query.skill, mode: 'insensitive' },
        },
      },
    });
  }

  if (query.location) {
    whereConditions.push({
      location: { contains: query.location, mode: 'insensitive' },
    });
  }

  const where: Prisma.UserWhereInput = whereConditions.length > 0 ? { AND: whereConditions } : {};
  const skip = (query.page - 1) * query.limit;

  const [total, rows, distinctSkills, distinctLocations] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: USER_DISCOVERY_SELECT,
      orderBy: buildOrderBy(query.sort),
      skip,
      take: query.limit,
    }),
    prisma.skill.findMany({
      distinct: ['name'],
      select: { name: true },
      orderBy: { name: 'asc' },
      take: 50,
    }),
    prisma.user.findMany({
      where: { location: { not: null } },
      distinct: ['location'],
      select: { location: true },
      orderBy: { location: 'asc' },
      take: 50,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return {
    users: rows.map(mapUserDiscoveryItem),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
    filters: {
      availableSkills: distinctSkills.map((item) => item.name),
      availableLocations: distinctLocations
        .map((item) => item.location)
        .filter((loc): loc is string => Boolean(loc && loc.trim().length > 0)),
    },
  };
}
