import type {
  AuthUser,
  BlogPostDto,
  ConnectionDto,
  DeveloperEndorsementsPayload,
  MyProfile,
  NotificationDto,
  ProjectDto,
  UserDiscoveryItemDto,
} from '@devconnect/shared';

export const mockAuthUser: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Adarsh Gowda',
  username: 'adarsh_dev',
  email: 'adarsh@devconnect.local',
  avatar: null,
  bio: 'Full-stack TypeScript engineer building reliable developer tools.',
  location: 'Bengaluru, India',
  githubUrl: 'https://github.com/adarsh_dev',
  linkedinUrl: 'https://linkedin.com/in/adarsh_dev',
  portfolioUrl: 'https://adarsh.dev',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
};

export const mockProject: ProjectDto = {
  id: '22222222-2222-4222-8222-222222222222',
  userId: mockAuthUser.id,
  title: 'Distributed Rate Limiter',
  description: 'Token-bucket API limiter written in TypeScript and Redis.',
  techStack: ['TypeScript', 'PostgreSQL', 'Redis'],
  githubUrl: 'https://github.com/adarsh_dev/limiter',
  liveUrl: 'https://limiter.adarsh.dev',
  createdAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-04T10:00:00.000Z',
};

export const mockMyProfile: MyProfile = {
  ...mockAuthUser,
  connectionCount: 3,
  skills: [
    {
      id: '33333333-3333-4333-8333-333333333331',
      userId: mockAuthUser.id,
      name: 'TypeScript',
      endorsementCount: 2,
    },
    {
      id: '33333333-3333-4333-8333-333333333332',
      userId: mockAuthUser.id,
      name: 'PostgreSQL',
      endorsementCount: 1,
    },
  ],
  projects: [mockProject],
};

export const mockBlogPost: BlogPostDto = {
  id: '44444444-4444-4444-8444-444444444444',
  userId: mockAuthUser.id,
  title: 'Zero-Downtime Migrations in Prisma',
  slug: 'zero-downtime-migrations-in-prisma',
  content:
    '## Strategy\n\nUse expand-and-contract steps for safe schema rollouts.\n\n```sql\nCREATE INDEX CONCURRENTLY idx_users ON "User"(name);\n```',
  excerpt: 'Safe expand-and-contract migrations for production PostgreSQL.',
  published: true,
  createdAt: '2026-12-03T10:00:00.000Z',
  updatedAt: '2026-12-03T12:00:00.000Z',
  author: {
    id: mockAuthUser.id,
    name: mockAuthUser.name,
    username: mockAuthUser.username,
    avatar: null,
  },
};

export const mockDiscoveryDeveloper: UserDiscoveryItemDto = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Priya Sharma',
  username: 'priya_builds',
  avatar: null,
  bio: 'Frontend Architect & Design Systems lead.',
  location: 'Singapore',
  createdAt: '2026-12-01T10:00:00.000Z',
  skills: [
    {
      id: '33333333-3333-4333-8333-333333333333',
      userId: '55555555-5555-4555-8555-555555555555',
      name: 'React',
      endorsementCount: 4,
    },
  ],
  projectCount: 3,
};

export const mockConnectionItem: ConnectionDto = {
  id: '66666666-6666-4666-8666-666666666666',
  requesterId: mockDiscoveryDeveloper.id,
  receiverId: mockAuthUser.id,
  status: 'PENDING',
  createdAt: '2026-12-06T08:00:00.000Z',
  updatedAt: '2026-12-06T08:00:00.000Z',
  user: {
    id: mockDiscoveryDeveloper.id,
    name: mockDiscoveryDeveloper.name,
    username: mockDiscoveryDeveloper.username,
    avatar: null,
    bio: mockDiscoveryDeveloper.bio,
    location: mockDiscoveryDeveloper.location,
  },
};

export const mockEndorsementsPayload: DeveloperEndorsementsPayload = {
  developerId: mockDiscoveryDeveloper.id,
  username: mockDiscoveryDeveloper.username,
  totalEndorsements: 4,
  canEndorse: true,
  topSkills: [
    {
      skillId: mockDiscoveryDeveloper.skills[0].id,
      name: 'React',
      endorsementCount: 4,
      viewerHasEndorsed: false,
      viewerEndorsementId: null,
    },
  ],
  skills: [
    {
      skillId: mockDiscoveryDeveloper.skills[0].id,
      name: 'React',
      endorsementCount: 4,
      viewerHasEndorsed: false,
      viewerEndorsementId: null,
    },
  ],
  endorsements: [],
};

export const mockNotification: NotificationDto = {
  id: '77777777-7777-4777-8777-777777777777',
  recipientId: mockAuthUser.id,
  actorId: mockDiscoveryDeveloper.id,
  type: 'SKILL_ENDORSED',
  message: 'Priya Sharma endorsed your TypeScript skill.',
  read: false,
  createdAt: new Date().toISOString(),
  actor: {
    id: mockDiscoveryDeveloper.id,
    name: mockDiscoveryDeveloper.name,
    username: mockDiscoveryDeveloper.username,
    avatar: null,
  },
};
