import { scryptSync } from 'node:crypto';
import { ConnectionStatus, NotificationType } from '../src/generated/prisma/client.js';
import { disconnectDatabase, getPrismaClient } from '../src/lib/prisma.js';

function createDevPlaceholderHash(label: string): string {
  // Deterministic non-production placeholder hash for local development seeding only.
  return `scrypt:dev:${scryptSync(label, 'devconnect-local-seed-salt', 32).toString('hex')}`;
}

async function main(): Promise<void> {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new Error('DATABASE_URL must be configured before running the seed script.');
  }

  console.log('[seed] Seeding DevConnect development database...');

  const [adarsh, priya, marcus] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'adarsh.demo@devconnect.local' },
      update: {},
      create: {
        name: 'Adarsh Gowda',
        username: 'adarsh_dev',
        email: 'adarsh.demo@devconnect.local',
        passwordHash: createDevPlaceholderHash('demo-user-adarsh'),
        avatar: 'https://api.dicebear.com/9.x/initials/svg?seed=Adarsh%20Gowda',
        bio: 'Full-stack TypeScript engineer building developer tools and scalable APIs.',
        location: 'Bengaluru, India',
        githubUrl: 'https://github.com/example-adarsh',
        linkedinUrl: 'https://linkedin.com/in/example-adarsh',
        portfolioUrl: 'https://adarsh.example.dev',
      },
    }),
    prisma.user.upsert({
      where: { email: 'priya.demo@devconnect.local' },
      update: {},
      create: {
        name: 'Priya Sharma',
        username: 'priya_builds',
        email: 'priya.demo@devconnect.local',
        passwordHash: createDevPlaceholderHash('demo-user-priya'),
        avatar: 'https://api.dicebear.com/9.x/initials/svg?seed=Priya%20Sharma',
        bio: 'Frontend architect focused on React, design systems, and web performance.',
        location: 'Hyderabad, India',
        githubUrl: 'https://github.com/example-priya',
        linkedinUrl: 'https://linkedin.com/in/example-priya',
        portfolioUrl: 'https://priya.example.dev',
      },
    }),
    prisma.user.upsert({
      where: { email: 'marcus.demo@devconnect.local' },
      update: {},
      create: {
        name: 'Marcus Chen',
        username: 'marcus_cloud',
        email: 'marcus.demo@devconnect.local',
        passwordHash: createDevPlaceholderHash('demo-user-marcus'),
        avatar: 'https://api.dicebear.com/9.x/initials/svg?seed=Marcus%20Chen',
        bio: 'Backend & PostgreSQL specialist interested in distributed systems and Prisma.',
        location: 'Singapore',
        githubUrl: 'https://github.com/example-marcus',
        linkedinUrl: 'https://linkedin.com/in/example-marcus',
      },
    }),
  ]);

  // Seed Projects (idempotent by deterministic IDs)
  const projects = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      userId: adarsh.id,
      title: 'DevConnect Platform',
      description:
        'Developer networking and portfolio platform built with React, Express, and Prisma.',
      techStack: ['TypeScript', 'React', 'Node.js', 'Express', 'PostgreSQL', 'Prisma'],
      githubUrl: 'https://github.com/example-adarsh/devconnect',
      liveUrl: 'https://devconnect.example.dev',
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      userId: priya.id,
      title: 'PulseUI Component Kit',
      description: 'Accessible Tailwind CSS and React 19 UI primitives for developer dashboards.',
      techStack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'],
      githubUrl: 'https://github.com/example-priya/pulse-ui',
      liveUrl: 'https://pulseui.example.dev',
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      userId: marcus.id,
      title: 'PgPulse Query Analyzer',
      description: 'Lightweight PostgreSQL slow-query visualizer and index advisor.',
      techStack: ['Node.js', 'PostgreSQL', 'Docker', 'TypeScript'],
      githubUrl: 'https://github.com/example-marcus/pgpulse',
    },
  ];

  for (const project of projects) {
    await prisma.project.upsert({
      where: { id: project.id },
      update: {},
      create: project,
    });
  }

  // Seed BlogPosts
  await prisma.blogPost.upsert({
    where: { slug: 'designing-scalable-prisma-schemas-for-devconnect' },
    update: {},
    create: {
      userId: adarsh.id,
      title: 'Designing Scalable Prisma Schemas for DevConnect',
      slug: 'designing-scalable-prisma-schemas-for-devconnect',
      excerpt:
        'How we modeled users, skills, endorsements, and bidirectional connections in PostgreSQL.',
      content:
        'A clean relational schema uses foreign keys, composite unique constraints, and targeted indexes to keep social graph queries fast and consistent.',
      published: true,
    },
  });

  await prisma.blogPost.upsert({
    where: { slug: 'react-query-patterns-for-developer-portfolios' },
    update: {},
    create: {
      userId: priya.id,
      title: 'React Query Patterns for Developer Portfolios',
      slug: 'react-query-patterns-for-developer-portfolios',
      excerpt: 'Separating server cache state from local UI state with TanStack Query and Zustand.',
      content:
        'Draft notes on cache invalidation, optimistic endorsements, and clean API client abstractions.',
      published: false,
    },
  });

  // Seed Skills
  const skillInputs = [
    { userId: adarsh.id, name: 'TypeScript' },
    { userId: adarsh.id, name: 'PostgreSQL' },
    { userId: priya.id, name: 'React' },
    { userId: priya.id, name: 'Tailwind CSS' },
    { userId: marcus.id, name: 'Prisma ORM' },
  ];

  const createdSkills = [];
  for (const skill of skillInputs) {
    const record = await prisma.skill.upsert({
      where: { userId_name: { userId: skill.userId, name: skill.name } },
      update: {},
      create: skill,
    });
    createdSkills.push(record);
  }

  const [adarshTs, adarshPg, priyaReact] = createdSkills;

  // Seed Endorsements (strictly cross-user: never self-endorsement)
  const endorsements = [
    { skillId: adarshTs.id, endorsedByUserId: priya.id },
    { skillId: adarshPg.id, endorsedByUserId: marcus.id },
    { skillId: priyaReact.id, endorsedByUserId: adarsh.id },
  ];

  for (const endorsement of endorsements) {
    await prisma.endorsement.upsert({
      where: {
        skillId_endorsedByUserId: {
          skillId: endorsement.skillId,
          endorsedByUserId: endorsement.endorsedByUserId,
        },
      },
      update: {},
      create: endorsement,
    });
  }

  // Seed Connections (check either direction before inserting)
  const existingAdarshPriya = await prisma.connection.findFirst({
    where: {
      OR: [
        { requesterId: adarsh.id, receiverId: priya.id },
        { requesterId: priya.id, receiverId: adarsh.id },
      ],
    },
  });

  if (!existingAdarshPriya) {
    await prisma.connection.create({
      data: {
        requesterId: adarsh.id,
        receiverId: priya.id,
        status: ConnectionStatus.ACCEPTED,
      },
    });
  }

  const existingMarcusAdarsh = await prisma.connection.findFirst({
    where: {
      OR: [
        { requesterId: marcus.id, receiverId: adarsh.id },
        { requesterId: adarsh.id, receiverId: marcus.id },
      ],
    },
  });

  if (!existingMarcusAdarsh) {
    await prisma.connection.create({
      data: {
        requesterId: marcus.id,
        receiverId: adarsh.id,
        status: ConnectionStatus.PENDING,
      },
    });
  }

  // Seed Notifications (idempotent by deterministic IDs)
  const notifications = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      recipientId: adarsh.id,
      actorId: priya.id,
      type: NotificationType.SKILL_ENDORSED,
      message: 'Priya Sharma endorsed your TypeScript skill.',
      read: false,
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      recipientId: adarsh.id,
      actorId: marcus.id,
      type: NotificationType.CONNECTION_REQUEST,
      message: 'Marcus Chen sent you a connection request.',
      read: false,
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      recipientId: priya.id,
      actorId: adarsh.id,
      type: NotificationType.CONNECTION_ACCEPTED,
      message: 'Adarsh Gowda accepted your connection.',
      read: true,
    },
  ];

  for (const notification of notifications) {
    await prisma.notification.upsert({
      where: { id: notification.id },
      update: {},
      create: notification,
    });
  }

  console.log(
    '[seed] Seeded users, projects, blog posts, skills, endorsements, connections, and notifications.',
  );
}

main()
  .catch((error) => {
    console.error('[seed] Failed to seed database:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
