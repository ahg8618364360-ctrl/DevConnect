import type {
  DashboardActivityItemDto,
  DashboardPayload,
  DashboardSuggestedDeveloperDto,
  DashboardTrendingPostDto,
} from '@devconnect/shared';
import { ConnectionStatus } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { AppError } from '../utils/errors.js';
import { getUserNotifications } from './notification.service.js';

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  bio: true,
  location: true,
  createdAt: true,
} as const;

const ACTOR_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
} as const;

const TRENDING_CRITERIA =
  'Ranked from live PostgreSQL records using publication recency (30-day window), author skill endorsements, author accepted connections, and network affinity.';

export async function getPersonalizedDashboard(currentUserId: string): Promise<DashboardPayload> {
  const prisma = requireDatabase();

  const [
    viewer,
    viewerSkills,
    viewerConnections,
    projectsCount,
    endorsementsCount,
    publishedBlogsCount,
    notificationsPayload,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: currentUserId },
      select: USER_SUMMARY_SELECT,
    }),
    prisma.skill.findMany({
      where: { userId: currentUserId },
      select: { name: true },
    }),
    prisma.connection.findMany({
      where: {
        OR: [{ requesterId: currentUserId }, { receiverId: currentUserId }],
      },
      select: {
        id: true,
        requesterId: true,
        receiverId: true,
        status: true,
        updatedAt: true,
        requester: { select: ACTOR_SELECT },
        receiver: { select: ACTOR_SELECT },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.project.count({ where: { userId: currentUserId } }),
    prisma.endorsement.count({ where: { skill: { userId: currentUserId } } }),
    prisma.blogPost.count({ where: { userId: currentUserId, published: true } }),
    getUserNotifications(currentUserId, { limit: 5 }),
  ]);

  if (!viewer) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const acceptedPeerIds = new Set<string>();
  const excludedSuggestionIds = new Set<string>([currentUserId]);
  let pendingReceivedCount = 0;
  let pendingSentCount = 0;

  for (const conn of viewerConnections) {
    const peerId = conn.requesterId === currentUserId ? conn.receiverId : conn.requesterId;
    if (conn.status === ConnectionStatus.ACCEPTED) {
      acceptedPeerIds.add(peerId);
      excludedSuggestionIds.add(peerId);
    } else if (conn.status === ConnectionStatus.PENDING) {
      excludedSuggestionIds.add(peerId);
      if (conn.receiverId === currentUserId) {
        pendingReceivedCount += 1;
      } else {
        pendingSentCount += 1;
      }
    }
  }

  const scopeUserIds = [currentUserId, ...acceptedPeerIds];
  const viewerSkillMap = new Map<string, string>();
  for (const s of viewerSkills) {
    const normalized = s.name.trim().toLowerCase();
    if (normalized) {
      viewerSkillMap.set(normalized, s.name.trim());
    }
  }

  // Fetch suggested developer candidates, recent published posts, and network activity in parallel
  const [candidateUsers, publishedPosts, recentProjects, recentNetworkPosts, recentEndorsements] =
    await Promise.all([
      prisma.user.findMany({
        where: {
          id: { notIn: Array.from(excludedSuggestionIds) },
        },
        select: {
          id: true,
          name: true,
          username: true,
          avatar: true,
          bio: true,
          location: true,
          createdAt: true,
          skills: {
            select: {
              name: true,
              _count: { select: { endorsements: true } },
            },
            orderBy: { name: 'asc' },
          },
          _count: {
            select: { projects: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        include: {
          user: { select: ACTOR_SELECT },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      prisma.project.findMany({
        where: { userId: { in: scopeUserIds } },
        include: {
          user: { select: ACTOR_SELECT },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.blogPost.findMany({
        where: { userId: { in: scopeUserIds }, published: true },
        include: {
          user: { select: ACTOR_SELECT },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.endorsement.findMany({
        where: {
          OR: [{ endorsedByUserId: currentUserId }, { skill: { userId: currentUserId } }],
        },
        include: {
          endorsedBy: { select: ACTOR_SELECT },
          skill: {
            select: {
              name: true,
              user: { select: ACTOR_SELECT },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

  // Rank connection suggestions by shared skills, received endorsements, project count, recency
  const rankedSuggestions: Array<{
    dto: DashboardSuggestedDeveloperDto;
    sharedCount: number;
    endorsementCount: number;
    projectCount: number;
    createdAtMs: number;
  }> = candidateUsers.map((candidate) => {
    const sharedSkills: string[] = [];
    let candidateEndorsements = 0;

    for (const skill of candidate.skills) {
      candidateEndorsements += skill._count.endorsements;
      const key = skill.name.trim().toLowerCase();
      if (viewerSkillMap.has(key)) {
        sharedSkills.push(skill.name);
      }
    }

    let suggestionReason = 'Active developer on DevConnect';
    if (sharedSkills.length > 0) {
      suggestionReason = `${sharedSkills.length} shared ${sharedSkills.length === 1 ? 'skill' : 'skills'}: ${sharedSkills.slice(0, 2).join(', ')}`;
    } else if (candidate._count.projects > 0) {
      suggestionReason = `Published ${candidate._count.projects} ${candidate._count.projects === 1 ? 'project' : 'projects'}`;
    } else if (candidateEndorsements > 0) {
      suggestionReason = `${candidateEndorsements} skill ${candidateEndorsements === 1 ? 'endorsement' : 'endorsements'}`;
    }

    return {
      dto: {
        id: candidate.id,
        name: candidate.name,
        username: candidate.username,
        avatar: candidate.avatar,
        bio: candidate.bio,
        location: candidate.location,
        skills: candidate.skills.map((s) => s.name).slice(0, 4),
        sharedSkills,
        projectCount: candidate._count.projects,
        endorsementCount: candidateEndorsements,
        suggestionReason,
      },
      sharedCount: sharedSkills.length,
      endorsementCount: candidateEndorsements,
      projectCount: candidate._count.projects,
      createdAtMs: candidate.createdAt.getTime(),
    };
  });

  rankedSuggestions.sort(
    (a, b) =>
      b.sharedCount - a.sharedCount ||
      b.endorsementCount - a.endorsementCount ||
      b.projectCount - a.projectCount ||
      b.createdAtMs - a.createdAtMs,
  );

  const suggestedDevelopers = rankedSuggestions.slice(0, 4).map((item) => item.dto);

  // Rank trending published blog posts using honest author credibility + recency metric
  const authorIds = Array.from(new Set(publishedPosts.map((post) => post.userId)));
  const authorConnCounts = new Map<string, number>();
  const authorEndorsementCounts = new Map<string, number>();

  if (authorIds.length > 0) {
    const [authorConnections, authorEndorsements] = await Promise.all([
      prisma.connection.findMany({
        where: {
          status: ConnectionStatus.ACCEPTED,
          OR: [{ requesterId: { in: authorIds } }, { receiverId: { in: authorIds } }],
        },
        select: { requesterId: true, receiverId: true },
      }),
      prisma.endorsement.findMany({
        where: { skill: { userId: { in: authorIds } } },
        select: { skill: { select: { userId: true } } },
      }),
    ]);

    for (const row of authorConnections) {
      if (authorIds.includes(row.requesterId)) {
        authorConnCounts.set(row.requesterId, (authorConnCounts.get(row.requesterId) ?? 0) + 1);
      }
      if (authorIds.includes(row.receiverId)) {
        authorConnCounts.set(row.receiverId, (authorConnCounts.get(row.receiverId) ?? 0) + 1);
      }
    }

    for (const row of authorEndorsements) {
      const uid = row.skill.userId;
      authorEndorsementCounts.set(uid, (authorEndorsementCounts.get(uid) ?? 0) + 1);
    }
  }

  const nowMs = Date.now();
  const scoredPosts: Array<{ dto: DashboardTrendingPostDto; score: number; createdMs: number }> =
    publishedPosts.map((post) => {
      const authorConns = authorConnCounts.get(post.userId) ?? 0;
      const authorEnds = authorEndorsementCounts.get(post.userId) ?? 0;
      const ageDays = Math.max(0, (nowMs - post.createdAt.getTime()) / (1000 * 60 * 60 * 24));
      const recencyPoints = Math.max(0, 30 - ageDays);
      const networkBonus = acceptedPeerIds.has(post.userId) ? 5 : 0;
      const score = recencyPoints + authorEnds * 3 + authorConns * 2 + networkBonus;

      const noteParts: string[] = [];
      if (authorEnds > 0) {
        noteParts.push(`${authorEnds} ${authorEnds === 1 ? 'endorsement' : 'endorsements'}`);
      }
      if (authorConns > 0) {
        noteParts.push(`${authorConns} ${authorConns === 1 ? 'connection' : 'connections'}`);
      }
      const rankingNote =
        noteParts.length > 0
          ? `Author: ${noteParts.join(' • ')}`
          : ageDays < 1
            ? 'Published today'
            : `Published ${Math.floor(ageDays)}d ago`;

      return {
        dto: {
          post: {
            id: post.id,
            userId: post.userId,
            title: post.title,
            slug: post.slug,
            content: post.content,
            excerpt: post.excerpt,
            published: post.published,
            createdAt: post.createdAt.toISOString(),
            updatedAt: post.updatedAt.toISOString(),
            author: post.user,
          },
          authorConnectionsCount: authorConns,
          authorEndorsementsCount: authorEnds,
          rankingNote,
        },
        score,
        createdMs: post.createdAt.getTime(),
      };
    });

  scoredPosts.sort((a, b) => b.score - a.score || b.createdMs - a.createdMs);
  const trendingPosts = scoredPosts.slice(0, 4).map((entry) => entry.dto);

  // Compose chronological recent activity feed from verified PostgreSQL records
  const activityItems: DashboardActivityItemDto[] = [];

  for (const conn of viewerConnections) {
    if (conn.status !== ConnectionStatus.ACCEPTED) continue;
    const peer = conn.requesterId === currentUserId ? conn.receiver : conn.requester;
    activityItems.push({
      id: `conn-${conn.id}`,
      type: 'CONNECTION_ACCEPTED',
      title: `Connected with ${peer.name}`,
      description: `@${peer.username} is now in your developer network.`,
      href: `/developers/${encodeURIComponent(peer.username)}`,
      createdAt: conn.updatedAt.toISOString(),
      actor: peer,
    });
  }

  for (const endorsement of recentEndorsements) {
    const isRecipient = endorsement.skill.user.id === currentUserId;
    const actor = isRecipient ? endorsement.endorsedBy : endorsement.skill.user;
    activityItems.push({
      id: `end-${endorsement.id}`,
      type: 'SKILL_ENDORSED',
      title: isRecipient
        ? `${endorsement.endorsedBy.name} endorsed your ${endorsement.skill.name} skill`
        : `You endorsed ${endorsement.skill.user.name} for ${endorsement.skill.name}`,
      description: `@${actor.username} • Skill verification`,
      href: isRecipient ? '/profile' : `/developers/${encodeURIComponent(actor.username)}`,
      createdAt: endorsement.createdAt.toISOString(),
      actor,
    });
  }

  for (const project of recentProjects) {
    const isSelf = project.userId === currentUserId;
    activityItems.push({
      id: `proj-${project.id}`,
      type: 'PROJECT_CREATED',
      title: isSelf
        ? `Published project "${project.title}"`
        : `${project.user.name} shipped "${project.title}"`,
      description: project.techStack.slice(0, 3).join(', ') || 'Portfolio project',
      href: isSelf ? '/profile' : `/developers/${encodeURIComponent(project.user.username)}`,
      createdAt: project.createdAt.toISOString(),
      actor: project.user,
    });
  }

  for (const post of recentNetworkPosts) {
    const isSelf = post.userId === currentUserId;
    activityItems.push({
      id: `blog-${post.id}`,
      type: 'BLOG_PUBLISHED',
      title: isSelf
        ? `Published article "${post.title}"`
        : `${post.user.name} published "${post.title}"`,
      description: post.excerpt?.trim() || 'Technical write-up',
      href: `/blogs/${encodeURIComponent(post.slug)}`,
      createdAt: post.createdAt.toISOString(),
      actor: post.user,
    });
  }

  activityItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    user: {
      id: viewer.id,
      name: viewer.name,
      username: viewer.username,
      avatar: viewer.avatar,
      bio: viewer.bio,
      location: viewer.location,
      createdAt: viewer.createdAt.toISOString(),
    },
    stats: {
      connectionsCount: acceptedPeerIds.size,
      pendingReceivedCount,
      pendingSentCount,
      projectsCount,
      endorsementsCount,
      skillsCount: viewerSkills.length,
      publishedBlogsCount,
      unreadNotificationsCount: notificationsPayload.unreadCount,
    },
    recentActivity: activityItems.slice(0, 8),
    suggestedDevelopers,
    trendingPosts,
    trendingCriteria: TRENDING_CRITERIA,
    recentNotifications: notificationsPayload.notifications,
  };
}
